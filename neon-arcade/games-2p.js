/* NEON ARCADE — local 2-player games (P1: WASD · P2: arrow keys) */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     PONG DUEL
     ============================================================ */
  A.register({
    id: 'pong-duel',
    name: 'Pong Duel',
    emoji: '🏓',
    cat: '2P',
    blurb: 'Two paddles, one ball, no friends afterward.',
    glow: '#22d3ee',
    noBest: true,
    mount(root, api) {
      const W = 640, H = 420, PW = 12, PH = 86, PSPEED = 520, TARGET = 7;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const p1 = { x: 26, y: H / 2 - PH / 2, score: 0, color: '#22d3ee' };
      const p2 = { x: W - 38, y: H / 2 - PH / 2, score: 0, color: '#f472b6' };
      const ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 8 };
      let state = 'serve', serveT = 1.1, serveDir = 1, time = 0, winner = 0, trail = [];

      function centerBall() {
        ball.x = W / 2; ball.y = H / 2; ball.vx = 0; ball.vy = 0;
        trail = [];
      }

      function reset() {
        p1.score = p2.score = 0;
        p1.y = p2.y = H / 2 - PH / 2;
        winner = 0;
        state = 'serve';
        serveT = 1.1;
        serveDir = Math.random() < 0.5 ? 1 : -1;
        centerBall();
      }

      function serve() {
        const ang = A.rand(-0.5, 0.5);
        const sp = 370;
        ball.vx = Math.cos(ang) * sp * serveDir;
        ball.vy = Math.sin(ang) * sp;
        state = 'play';
        api.sfx('paddle');
      }

      function point(who) {
        if (who === 1) p1.score++; else p2.score++;
        api.sfx(who === 1 ? 'coin' : 'hit');
        if (p1.score >= TARGET || p2.score >= TARGET) {
          state = 'over';
          winner = who;
          api.sfx('win');
        } else {
          state = 'serve';
          serveT = 0.9;
          serveDir = who === 1 ? 1 : -1;
          centerBall();
        }
      }

      function stepBall(dt) {
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;

        if (ball.y - ball.r < 0 && ball.vy < 0) { ball.y = ball.r; ball.vy *= -1; api.sfx('move'); }
        if (ball.y + ball.r > H && ball.vy > 0) { ball.y = H - ball.r; ball.vy *= -1; api.sfx('move'); }

        if (ball.vx < 0 && ball.x - ball.r <= p1.x + PW && ball.x + ball.r >= p1.x &&
            ball.y + ball.r >= p1.y && ball.y - ball.r <= p1.y + PH) {
          ball.x = p1.x + PW + ball.r;
          const rel = A.clamp((ball.y - (p1.y + PH / 2)) / (PH / 2), -1, 1);
          const sp = Math.min(Math.hypot(ball.vx, ball.vy) * 1.045, 760);
          const ang = rel * Math.PI / 3;
          ball.vx = Math.cos(ang) * sp;
          ball.vy = Math.sin(ang) * sp;
          api.sfx('paddle');
        }
        if (ball.vx > 0 && ball.x + ball.r >= p2.x && ball.x - ball.r <= p2.x + PW &&
            ball.y + ball.r >= p2.y && ball.y - ball.r <= p2.y + PH) {
          ball.x = p2.x - ball.r;
          const rel = A.clamp((ball.y - (p2.y + PH / 2)) / (PH / 2), -1, 1);
          const sp = Math.min(Math.hypot(ball.vx, ball.vy) * 1.045, 760);
          const ang = rel * Math.PI / 3;
          ball.vx = -Math.cos(ang) * sp;
          ball.vy = Math.sin(ang) * sp;
          api.sfx('paddle');
        }

        if (ball.x < -30) point(2);
        else if (ball.x > W + 30) point(1);
      }

      reset();

      api.loop(dt => {
        time += dt;

        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        if (keys.down('KeyW')) p1.y -= PSPEED * dt;
        if (keys.down('KeyS')) p1.y += PSPEED * dt;
        if (keys.down('ArrowUp')) p2.y -= PSPEED * dt;
        if (keys.down('ArrowDown')) p2.y += PSPEED * dt;
        p1.y = A.clamp(p1.y, 0, H - PH);
        p2.y = A.clamp(p2.y, 0, H - PH);

        if (state === 'serve') {
          serveT -= dt;
          if (serveT <= 0) serve();
        }

        if (state === 'play') {
          const speed = Math.hypot(ball.vx, ball.vy);
          const steps = Math.max(1, Math.ceil(speed * dt / 6));
          for (let i = 0; i < steps && state === 'play'; i++) stepBall(dt / steps);
          trail.unshift({ x: ball.x, y: ball.y });
          if (trail.length > 12) trail.pop();
        } else {
          trail.length = 0;
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, '#081120');
        bg.addColorStop(1, '#0a0a18');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(34,211,238,0.08)';
        ctx.lineWidth = 1;
        for (let x = 40; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

        ctx.setLineDash([8, 14]);
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = 'center';
        ctx.font = '900 92px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(34,211,238,0.10)';
        ctx.fillText(String(p1.score), W / 4, 120);
        ctx.fillStyle = 'rgba(244,114,182,0.10)';
        ctx.fillText(String(p2.score), W * 3 / 4, 120);
        ctx.font = '800 12px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(34,211,238,0.7)';
        ctx.fillText('P1', W / 4, 146);
        ctx.fillStyle = 'rgba(244,114,182,0.7)';
        ctx.fillText('P2', W * 3 / 4, 146);
        ctx.textAlign = 'left';

        for (const [pl, col] of [[p1, p1.color], [p2, p2.color]]) {
          ctx.save();
          ctx.shadowColor = col;
          ctx.shadowBlur = 18;
          ctx.fillStyle = col;
          A.roundRect(ctx, pl.x, pl.y, PW, PH, 6);
          ctx.fill();
          ctx.restore();
        }

        for (let i = trail.length - 1; i >= 0; i--) {
          const t = trail[i];
          ctx.globalAlpha = (1 - i / trail.length) * 0.22;
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath(); ctx.arc(t.x, t.y, ball.r * (1 - i / trail.length * 0.6), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.save();
        ctx.shadowColor = 'rgba(255,255,255,0.9)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        ctx.fillStyle = 'rgba(139,147,173,0.6)';
        ctx.font = '700 12px "Segoe UI", sans-serif';
        ctx.fillText('P1  W / S', 26, H - 22);
        ctx.textAlign = 'right';
        ctx.fillText('P2  ↑ / ↓', W - 26, H - 22);
        ctx.textAlign = 'left';

        if (state === 'serve') {
          ctx.fillStyle = 'rgba(139,147,173,0.7)';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('get ready…', W / 2, H - 26);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,8,15,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = winner === 1 ? '#22d3ee' : '#f472b6';
          ctx.font = '900 48px "Segoe UI", sans-serif';
          ctx.fillText(winner === 1 ? 'P1 WINS!' : 'P2 WINS!', W / 2, H / 2 - 18);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText(p1.score + ' – ' + p2.score, W / 2, H / 2 + 22);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space for a rematch', W / 2, H / 2 + 60);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     SNAKE DUEL
     ============================================================ */
  A.register({
    id: 'snake-duel',
    name: 'Snake Duel',
    emoji: '🐍',
    cat: '2P',
    blurb: 'Two snakes, one apple, zero trust.',
    glow: '#4ade80',
    noBest: true,
    mount(root, api) {
      const W = 600, H = 480, CELL = 20, COLS = W / CELL, ROWS = H / CELL;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let p1, p2, food, state, acc, winner, p1Wins, p2Wins, time, flash;

      function hud() {
        api.hud('P1 <b class="hud-score">' + p1Wins + '</b> · P2 <b>' + p2Wins + '</b> · First to the next round wins it');
      }

      function placeFood() {
        const taken = new Set();
        for (const s of [...p1.body, ...p2.body]) taken.add(s.x + ',' + s.y);
        const free = [];
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!taken.has(x + ',' + y)) free.push({ x, y });
        return free.length ? A.pick(free) : null;
      }

      function startRound() {
        p1 = { body: [{ x: 6, y: 12 }, { x: 5, y: 12 }, { x: 4, y: 12 }], dir: { x: 1, y: 0 }, next: { x: 1, y: 0 }, alive: true };
        p2 = { body: [{ x: 23, y: 12 }, { x: 24, y: 12 }, { x: 25, y: 12 }], dir: { x: -1, y: 0 }, next: { x: -1, y: 0 }, alive: true };
        food = placeFood();
        state = 'ready';
        acc = 0;
        winner = 0;
        flash = 0;
        hud();
      }

      function tryDir(p, dx, dy) {
        if (p.dir.x === -dx && p.dir.y === -dy) return;
        p.next = { x: dx, y: dy };
        if (state === 'ready') state = 'playing';
      }

      function tickGame() {
        const h1 = { x: p1.body[0].x + p1.next.x, y: p1.body[0].y + p1.next.y };
        const h2 = { x: p2.body[0].x + p2.next.x, y: p2.body[0].y + p2.next.y };
        p1.dir = p1.next;
        p2.dir = p2.next;
        const wall = h => h.x < 0 || h.y < 0 || h.x >= COLS || h.y >= ROWS;
        const inBody = (h, body) => body.some(s => s.x === h.x && s.y === h.y);
        const headOn = h1.x === h2.x && h1.y === h2.y;
        const d1 = wall(h1) || inBody(h1, p1.body) || inBody(h1, p2.body) || headOn;
        const d2 = wall(h2) || inBody(h2, p2.body) || inBody(h2, p1.body) || headOn;
        if (d1) p1.alive = false;
        if (d2) p2.alive = false;
        if (!p1.alive || !p2.alive) {
          state = 'over';
          winner = !p1.alive && !p2.alive ? 0 : !p1.alive ? 2 : 1;
          if (winner === 1) p1Wins++;
          if (winner === 2) p2Wins++;
          flash = 1;
          api.sfx('lose');
          hud();
          return;
        }
        for (const [p, h] of [[p1, h1], [p2, h2]]) {
          p.body.unshift(h);
          if (food && food.x === h.x && food.y === h.y) {
            api.sfx('eat');
            food = placeFood();
          } else {
            p.body.pop();
          }
        }
      }

      function cell(x, y, color, glow, head, dir) {
        const px = x * CELL, py = y * CELL;
        ctx.save();
        if (glow) { ctx.shadowColor = color; ctx.shadowBlur = 10; }
        const g = ctx.createLinearGradient(px, py, px, py + CELL);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0.4)');
        ctx.fillStyle = g;
        A.roundRect(ctx, px + 1.5, py + 1.5, CELL - 3, CELL - 3, head ? 7 : 5);
        ctx.fill();
        ctx.restore();
        if (head) {
          ctx.fillStyle = '#04120c';
          const ex = dir.y !== 0 ? 4 : 3, ey = dir.x !== 0 ? 4 : 3;
          const ox = dir.x * 2.5, oy = dir.y * 2.5;
          ctx.beginPath(); ctx.arc(px + CELL / 2 - ex + ox, py + CELL / 2 - ey + oy, 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(px + CELL / 2 + ex + ox, py + CELL / 2 + ey + oy, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }

      p1Wins = 0;
      p2Wins = 0;
      startRound();

      api.loop(dt => {
        time += dt;
        flash = Math.max(0, flash - dt * 2);

        if (keys.hit('KeyW')) tryDir(p1, 0, -1);
        if (keys.hit('KeyS')) tryDir(p1, 0, 1);
        if (keys.hit('KeyA')) tryDir(p1, -1, 0);
        if (keys.hit('KeyD')) tryDir(p1, 1, 0);
        if (keys.hit('ArrowUp')) tryDir(p2, 0, -1);
        if (keys.hit('ArrowDown')) tryDir(p2, 0, 1);
        if (keys.hit('ArrowLeft')) tryDir(p2, -1, 0);
        if (keys.hit('ArrowRight')) tryDir(p2, 1, 0);

        if (state === 'playing') {
          acc += dt;
          while (acc >= 0.13) { acc -= 0.13; tickGame(); if (state !== 'playing') break; }
        } else if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) {
          startRound();
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a1410');
        bg.addColorStop(1, '#05080c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(74,222,128,0.05)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= W; x += CELL) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
        for (let y = 0; y <= H; y += CELL) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }

        if (food) {
          const fx = food.x * CELL + CELL / 2, fy = food.y * CELL + CELL / 2;
          ctx.save();
          ctx.shadowColor = 'rgba(248,113,113,0.9)';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#f87171';
          ctx.beginPath(); ctx.arc(fx, fy, 7, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath(); ctx.ellipse(fx + 5, fy - 7, 3, 1.8, 0.5, 0, Math.PI * 2); ctx.fill();
        }

        for (let i = p2.body.length - 1; i >= 0; i--) cell(p2.body[i].x, p2.body[i].y, '#f472b6', i === 0, i === 0, p2.dir);
        for (let i = p1.body.length - 1; i >= 0; i--) cell(p1.body[i].x, p1.body[i].y, '#4ade80', i === 0, i === 0, p1.dir);

        // lengths
        ctx.font = '800 13px "Segoe UI", sans-serif';
        ctx.fillStyle = '#4ade80';
        ctx.fillText('P1 · ' + p1.body.length, 12, 22);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f472b6';
        ctx.fillText('P2 · ' + p2.body.length, W - 12, 22);
        ctx.textAlign = 'left';

        if (flash > 0) {
          ctx.fillStyle = 'rgba(251,113,133,' + flash * 0.25 + ')';
          ctx.fillRect(0, 0, W, H);
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(4,8,10,0.68)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#86efac';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('SNAKE DUEL', W / 2, H / 2 - 50);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Eat apples, grow, and make the other snake crash.', W / 2, H / 2 - 12);
          ctx.fillStyle = '#4ade80';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('P1  W A S D', W / 2, H / 2 + 26);
          ctx.fillStyle = '#f472b6';
          ctx.fillText('P2  ARROW KEYS', W / 2, H / 2 + 50);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('Press a direction to start', W / 2, H / 2 + 82);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,8,10,0.7)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = winner === 1 ? '#4ade80' : winner === 2 ? '#f472b6' : '#fbbf24';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText(winner === 1 ? 'P1 WINS!' : winner === 2 ? 'P2 WINS!' : 'DOUBLE KO!', W / 2, H / 2 - 30);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 20px "Segoe UI", sans-serif';
          ctx.fillText('Match  ' + p1Wins + ' – ' + p2Wins, W / 2, H / 2 + 8);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space for the next round', W / 2, H / 2 + 44);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     TRON DUEL
     ============================================================ */
  A.register({
    id: 'tron-duel',
    name: 'Tron Duel',
    emoji: '🏍️',
    cat: '2P',
    blurb: 'Leave a wall. Do not hit one.',
    glow: '#22d3ee',
    noBest: true,
    mount(root, api) {
      const W = 640, H = 400, CELL = 16, COLS = W / CELL, ROWS = H / CELL;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let p1, p2, occ, state, acc, interval, winner, p1Wins, p2Wins, time, flash, roundT;

      function hud() {
        api.hud('P1 <b class="hud-score">' + p1Wins + '</b> · P2 <b>' + p2Wins + '</b>');
      }

      const key = c => c.x + ',' + c.y;

      function startRound() {
        p1 = { x: 6, y: 12, dir: { x: 1, y: 0 }, next: { x: 1, y: 0 }, trail: [{ x: 6, y: 12 }], alive: true };
        p2 = { x: 33, y: 12, dir: { x: -1, y: 0 }, next: { x: -1, y: 0 }, trail: [{ x: 33, y: 12 }], alive: true };
        occ = new Set([key(p1), key(p2)]);
        state = 'ready';
        acc = 0;
        interval = 0.075;
        winner = 0;
        flash = 0;
        roundT = 0;
        hud();
      }

      function tryDir(p, dx, dy) {
        if (p.dir.x === -dx && p.dir.y === -dy) return;
        p.next = { x: dx, y: dy };
        if (state === 'ready') state = 'playing';
      }

      function tickGame() {
        p1.dir = p1.next;
        p2.dir = p2.next;
        const n1 = { x: p1.x + p1.dir.x, y: p1.y + p1.dir.y };
        const n2 = { x: p2.x + p2.dir.x, y: p2.y + p2.dir.y };
        const out = p => p.x < 0 || p.y < 0 || p.x >= COLS || p.y >= ROWS;
        const headOn = n1.x === n2.x && n1.y === n2.y;
        const d1 = out(n1) || occ.has(key(n1)) || headOn;
        const d2 = out(n2) || occ.has(key(n2)) || headOn;
        if (d1) p1.alive = false;
        if (d2) p2.alive = false;
        if (!p1.alive || !p2.alive) {
          state = 'over';
          winner = !p1.alive && !p2.alive ? 0 : !p1.alive ? 2 : 1;
          if (winner === 1) p1Wins++;
          if (winner === 2) p2Wins++;
          flash = 1;
          api.sfx('lose');
          hud();
          return;
        }
        p1.x = n1.x; p1.y = n1.y; p1.trail.push(n1); occ.add(key(n1));
        p2.x = n2.x; p2.y = n2.y; p2.trail.push(n2); occ.add(key(n2));
      }

      function drawTrail(trail, color, head, dir) {
        for (let i = 0; i < trail.length; i++) {
          const c = trail[i];
          const isHead = i === trail.length - 1;
          ctx.save();
          ctx.shadowColor = color;
          ctx.shadowBlur = isHead ? 16 : 6;
          ctx.fillStyle = isHead ? '#f8fafc' : color;
          A.roundRect(ctx, c.x * CELL + 2, c.y * CELL + 2, CELL - 4, CELL - 4, isHead ? 5 : 3);
          ctx.fill();
          ctx.restore();
          if (isHead && dir) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(c.x * CELL + CELL / 2 + dir.x * 3, c.y * CELL + CELL / 2 + dir.y * 3, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      p1Wins = 0;
      p2Wins = 0;
      startRound();

      api.loop(dt => {
        time += dt;
        flash = Math.max(0, flash - dt * 2);

        if (keys.hit('KeyW')) tryDir(p1, 0, -1);
        if (keys.hit('KeyS')) tryDir(p1, 0, 1);
        if (keys.hit('KeyA')) tryDir(p1, -1, 0);
        if (keys.hit('KeyD')) tryDir(p1, 1, 0);
        if (keys.hit('ArrowUp')) tryDir(p2, 0, -1);
        if (keys.hit('ArrowDown')) tryDir(p2, 0, 1);
        if (keys.hit('ArrowLeft')) tryDir(p2, -1, 0);
        if (keys.hit('ArrowRight')) tryDir(p2, 1, 0);

        if (state === 'playing') {
          roundT += dt;
          acc += dt;
          interval = Math.max(0.05, 0.075 - roundT * 0.002);
          while (acc >= interval) { acc -= interval; tickGame(); if (state !== 'playing') break; }
        } else if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) {
          startRound();
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#060a16');
        bg.addColorStop(1, '#04060c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(34,211,238,0.07)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= W; x += CELL) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
        for (let y = 0; y <= H; y += CELL) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }

        ctx.strokeStyle = 'rgba(34,211,238,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, W - 2, H - 2);

        drawTrail(p1.trail, '#22d3ee', true, p1.dir);
        drawTrail(p2.trail, '#f472b6', true, p2.dir);

        if (flash > 0) {
          ctx.fillStyle = 'rgba(251,113,133,' + flash * 0.22 + ')';
          ctx.fillRect(0, 0, W, H);
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(3,5,10,0.68)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#67e8f9';
          ctx.font = '900 44px "Segoe UI", sans-serif';
          ctx.fillText('TRON DUEL', W / 2, H / 2 - 52);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Leave a trail. Force the other rider into a wall.', W / 2, H / 2 - 14);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('P1  W A S D', W / 2, H / 2 + 24);
          ctx.fillStyle = '#f472b6';
          ctx.fillText('P2  ARROW KEYS', W / 2, H / 2 + 48);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('Press a direction to start', W / 2, H / 2 + 80);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(3,5,10,0.7)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = winner === 1 ? '#22d3ee' : winner === 2 ? '#f472b6' : '#fbbf24';
          ctx.font = '900 42px "Segoe UI", sans-serif';
          ctx.fillText(winner === 1 ? 'P1 WINS!' : winner === 2 ? 'P2 WINS!' : 'CRASH!', W / 2, H / 2 - 30);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 20px "Segoe UI", sans-serif';
          ctx.fillText('Match  ' + p1Wins + ' – ' + p2Wins, W / 2, H / 2 + 8);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space for the next round', W / 2, H / 2 + 44);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     SUMO PUSH
     ============================================================ */
  A.register({
    id: 'sumo-push',
    name: 'Sumo Push',
    emoji: '🤼',
    cat: '2P',
    blurb: 'Shove your rival out of the ring. First to 3 rounds.',
    glow: '#fbbf24',
    noBest: true,
    mount(root, api) {
      const W = 600, H = 520, CX = 300, CY = 258;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      function makePlayer(x, color) {
        return { x, y: CY, vx: 0, vy: 0, r: 27, color, wins: 0, cool: 0, lastDir: { x: 0, y: 0 } };
      }
      const p1 = makePlayer(CX - 95, '#22d3ee');
      const p2 = makePlayer(CX + 95, '#f472b6');

      let R, state, roundT, roundPause, bonkT, time, message, msgColor;

      function hud() {
        api.hud('P1 <b class="hud-score">' + p1.wins + '</b> · P2 <b>' + p2.wins + '</b> · First to 3');
      }

      function resetPositions() {
        p1.x = CX - 95; p1.y = CY; p1.vx = p1.vy = 0; p1.cool = 0; p1.lastDir = { x: 0, y: 0 };
        p2.x = CX + 95; p2.y = CY; p2.vx = p2.vy = 0; p2.cool = 0; p2.lastDir = { x: 0, y: 0 };
        R = 205;
        roundT = 0;
        message = '';
      }

      function resetMatch() {
        p1.wins = 0; p2.wins = 0;
        resetPositions();
        state = 'ready';
        time = 0;
        bonkT = 0;
        hud();
      }

      function dash(p, dx, dy) {
        if (p.cool > 0 || state !== 'playing') return;
        let ax = dx, ay = dy;
        if (!ax && !ay) {
          const ox = (p === p1 ? p2.x : p1.x) - p.x;
          const oy = (p === p1 ? p2.y : p1.y) - p.y;
          const d = Math.hypot(ox, oy) || 1;
          ax = ox / d; ay = oy / d;
        }
        p.vx += ax * 480;
        p.vy += ay * 480;
        p.cool = 1.3;
        api.sfx('whoosh');
      }

      function stepPlayer(p, ix, iy, dt) {
        if (ix || iy) {
          const len = Math.hypot(ix, iy) || 1;
          p.vx += (ix / len) * 1500 * dt;
          p.vy += (iy / len) * 1500 * dt;
          p.lastDir = { x: ix / len, y: iy / len };
        }
        const damp = Math.exp(-3.4 * dt);
        p.vx *= damp;
        p.vy *= damp;
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 330) { p.vx *= 330 / sp; p.vy *= 330 / sp; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.cool = Math.max(0, p.cool - dt);
      }

      function collide(dt) {
        const dx = p2.x - p1.x, dy = p2.y - p1.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const minD = p1.r + p2.r;
        if (d >= minD) return;
        const nx = dx / d, ny = dy / d;
        const overlap = minD - d;
        p1.x -= nx * overlap / 2; p1.y -= ny * overlap / 2;
        p2.x += nx * overlap / 2; p2.y += ny * overlap / 2;
        const v1n = p1.vx * nx + p1.vy * ny;
        const v2n = p2.vx * nx + p2.vy * ny;
        if (v1n - v2n > 0) {
          const diff = v2n - v1n;
          p1.vx += diff * nx; p1.vy += diff * ny;
          p2.vx -= diff * nx; p2.vy -= diff * ny;
          if (bonkT <= 0) { api.sfx('bonk'); bonkT = 0.14; }
        }
      }

      function endRound(winner, text) {
        state = 'roundover';
        roundPause = 1.3;
        message = text;
        msgColor = winner === 1 ? '#22d3ee' : winner === 2 ? '#f472b6' : '#fbbf24';
        if (winner === 1) p1.wins++;
        if (winner === 2) p2.wins++;
        api.sfx('boom');
        hud();
      }

      function drawPlayer(p, other) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath(); ctx.ellipse(0, p.r * 0.8, p.r * 0.95, p.r * 0.36, 0, 0, Math.PI * 2); ctx.fill();

        const g = ctx.createRadialGradient(-9, -11, 3, 0, 0, p.r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.22, p.color);
        g.addColorStop(1, 'rgba(0,0,0,0.55)');
        ctx.save();
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 18;
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        // belt
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(-p.r * 0.82, 5, p.r * 1.64, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(-4, 4, 8, 8);

        // topknot
        ctx.fillStyle = '#0b0b12';
        ctx.beginPath(); ctx.arc(0, -p.r - 3, 5, 0, Math.PI * 2); ctx.fill();

        // eyes toward opponent
        const ex = A.clamp((other.x - p.x) / 70, -1, 1) * 3;
        const ey = A.clamp((other.y - p.y) / 70, -1, 1) * 2;
        ctx.fillStyle = '#0b0b12';
        ctx.beginPath(); ctx.arc(-8 + ex, -9 + ey, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(8 + ex, -9 + ey, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(-9 + ex, -10 + ey, 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(7 + ex, -10 + ey, 0.9, 0, Math.PI * 2); ctx.fill();

        // dash cooldown ring
        if (p.cool > 0) {
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, p.r + 7, -Math.PI / 2, -Math.PI / 2 + (1 - p.cool / 1.3) * Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, p.r + 7, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }

      resetMatch();

      api.pointer(view, {
        down: () => {
          if (state === 'ready') state = 'playing';
          else if (state === 'over') resetMatch();
        }
      });

      api.loop(dt => {
        time += dt;
        bonkT = Math.max(0, bonkT - dt);

        if (state === 'playing') {
          roundT += dt;
          R = Math.max(135, 205 - roundT * 4.2);
          let ix1 = 0, iy1 = 0, ix2 = 0, iy2 = 0;
          if (keys.down('KeyA')) ix1--;
          if (keys.down('KeyD')) ix1++;
          if (keys.down('KeyW')) iy1--;
          if (keys.down('KeyS')) iy1++;
          if (keys.down('ArrowLeft')) ix2--;
          if (keys.down('ArrowRight')) ix2++;
          if (keys.down('ArrowUp')) iy2--;
          if (keys.down('ArrowDown')) iy2++;
          stepPlayer(p1, ix1, iy1, dt);
          stepPlayer(p2, ix2, iy2, dt);
          collide(dt);

          const d1 = Math.hypot(p1.x - CX, p1.y - CY);
          const d2 = Math.hypot(p2.x - CX, p2.y - CY);
          if (d1 > R && d2 > R) endRound(0, 'DOUBLE OUT');
          else if (d1 > R) endRound(2, 'P2 TAKES THE ROUND');
          else if (d2 > R) endRound(1, 'P1 TAKES THE ROUND');
        } else if (state === 'roundover') {
          roundPause -= dt;
          if (roundPause <= 0) {
            if (p1.wins >= 3 || p2.wins >= 3) {
              state = 'over';
              api.sfx('win');
            } else {
              resetPositions();
              state = 'playing';
            }
          }
        }

        if ((state === 'ready' || state === 'over') && (keys.hit('Space') || keys.hit('Enter'))) {
          if (state === 'ready') state = 'playing';
          else resetMatch();
        }
        if (state === 'playing') {
          if (keys.hit('Space')) dash(p1, p1.lastDir.x, p1.lastDir.y);
          if (keys.hit('Enter')) dash(p2, p2.lastDir.x, p2.lastDir.y);
        }

        /* ---------- draw ---------- */
        const bg = ctx.createRadialGradient(CX, CY, 40, CX, CY, 520);
        bg.addColorStop(0, '#1a1024');
        bg.addColorStop(1, '#07050d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(255,255,255,0.035)';
        ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 30) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 30) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }

        // arena
        const ag = ctx.createRadialGradient(CX, CY - 40, 30, CX, CY, R);
        ag.addColorStop(0, '#3b2a12');
        ag.addColorStop(0.7, '#241a0c');
        ag.addColorStop(1, '#120d06');
        ctx.fillStyle = ag;
        ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.shadowColor = 'rgba(251,191,36,0.7)';
        ctx.shadowBlur = 24;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = 'rgba(251,191,36,0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(CX, CY, R - 16, 0, Math.PI * 2); ctx.stroke();
        // ring markings
        ctx.strokeStyle = 'rgba(251,191,36,0.10)';
        ctx.beginPath(); ctx.moveTo(CX - 60, CY); ctx.lineTo(CX + 60, CY); ctx.stroke();

        drawPlayer(p1, p2);
        drawPlayer(p2, p1);

        // win dots
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i < p1.wins ? '#22d3ee' : 'rgba(255,255,255,0.12)';
          ctx.beginPath(); ctx.arc(W / 2 - 40 - i * 20, 26, 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = i < p2.wins ? '#f472b6' : 'rgba(255,255,255,0.12)';
          ctx.beginPath(); ctx.arc(W / 2 + 40 + i * 20, 26, 6, 0, Math.PI * 2); ctx.fill();
        }

        if (state === 'roundover' && message) {
          ctx.textAlign = 'center';
          ctx.fillStyle = msgColor;
          ctx.font = '900 26px "Segoe UI", sans-serif';
          ctx.fillText(message, W / 2, CY - R - 24);
          ctx.textAlign = 'left';
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,3,10,0.66)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 42px "Segoe UI", sans-serif';
          ctx.fillText('SUMO PUSH', W / 2, H / 2 - 58);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Shove the other sumo out of the ring.', W / 2, H / 2 - 20);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 13px "Segoe UI", sans-serif';
          ctx.fillText('P1  WASD  ·  Space dash', W / 2, H / 2 + 18);
          ctx.fillStyle = '#f472b6';
          ctx.fillText('P2  ARROWS  ·  Enter dash', W / 2, H / 2 + 42);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('The ring shrinks. First to 3 rounds. Press Space to start.', W / 2, H / 2 + 76);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,3,10,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = p1.wins >= 3 ? '#22d3ee' : '#f472b6';
          ctx.font = '900 44px "Segoe UI", sans-serif';
          ctx.fillText(p1.wins >= 3 ? 'P1 WINS THE MATCH' : 'P2 WINS THE MATCH', W / 2, H / 2 - 22);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 20px "Segoe UI", sans-serif';
          ctx.fillText(p1.wins + ' – ' + p2.wins, W / 2, H / 2 + 16);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space for a rematch', W / 2, H / 2 + 52);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     AIR HOCKEY
     ============================================================ */
  A.register({
    id: 'air-hockey',
    name: 'Air Hockey',
    emoji: '🏒',
    cat: '2P',
    blurb: 'Fast puck, two mallets, zero chill. First to 7.',
    glow: '#38bdf8',
    noBest: true,
    mount(root, api) {
      const W = 540, H = 640, L = 36, R = W - 36, TOP = 36, BOT = H - 36;
      const GOAL = 170;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const p1 = { x: W / 2, y: BOT - 70, r: 27, color: '#34d399', vx: 0, vy: 0 };
      const p2 = { x: W / 2, y: TOP + 70, r: 27, color: '#f472b6', vx: 0, vy: 0 };
      const puck = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 17 };
      let s1 = 0, s2 = 0, state = 'serve', serveT = 0.9, serveDir = 1, time = 0, winner = 0, message = '', restT = 0;

      function hud() {
        api.hud('P1 <b class="hud-score">' + s1 + '</b> · P2 <b>' + s2 + '</b> · First to 7');
      }

      function serve() {
        puck.x = W / 2; puck.y = H / 2;
        puck.vx = A.rand(-110, 110);
        puck.vy = serveDir * 250;
        state = 'play';
        message = '';
      }

      function resetMatch() {
        s1 = 0; s2 = 0; winner = 0;
        state = 'serve'; serveT = 1.0; serveDir = 1;
        p1.x = W / 2; p1.y = BOT - 70;
        p2.x = W / 2; p2.y = TOP + 70;
        puck.x = W / 2; puck.y = H / 2; puck.vx = 0; puck.vy = 0;
        message = '';
        hud();
      }

      function goal(who) {
        if (who === 1) { s1++; serveDir = 1; } else { s2++; serveDir = -1; }
        api.sfx('coin');
        message = who === 1 ? 'P1 SCORES!' : 'P2 SCORES!';
        hud();
        if (s1 >= 7 || s2 >= 7) {
          state = 'over';
          winner = who;
          api.sfx('win');
        } else {
          state = 'serve';
          serveT = 0.95;
          puck.x = W / 2; puck.y = H / 2; puck.vx = 0; puck.vy = 0;
        }
      }

      function collidePaddle(pad) {
        const dx = puck.x - pad.x, dy = puck.y - pad.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const minD = puck.r + pad.r;
        if (d >= minD) return;
        const nx = dx / d, ny = dy / d;
        puck.x = pad.x + nx * minD;
        puck.y = pad.y + ny * minD;
        const vn = puck.vx * nx + puck.vy * ny;
        if (vn < 0) {
          puck.vx -= 2 * vn * nx;
          puck.vy -= 2 * vn * ny;
        }
        puck.vx += nx * 100 + pad.vx * 0.32;
        puck.vy += ny * 100 + pad.vy * 0.32;
        const sp = Math.hypot(puck.vx, puck.vy);
        if (sp < 240) {
          const f = 240 / (sp || 1);
          puck.vx *= f; puck.vy *= f;
        } else if (sp > 950) {
          puck.vx *= 950 / sp; puck.vy *= 950 / sp;
        }
        api.sfx('paddle');
      }

      resetMatch();

      api.loop(dt => {
        time += dt;

        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) resetMatch();

        // paddles
        const PS = 470;
        const ox1 = p1.x, oy1 = p1.y, ox2 = p2.x, oy2 = p2.y;
        if (keys.down('KeyA')) p1.x -= PS * dt;
        if (keys.down('KeyD')) p1.x += PS * dt;
        if (keys.down('KeyW')) p1.y -= PS * dt;
        if (keys.down('KeyS')) p1.y += PS * dt;
        if (keys.down('ArrowLeft')) p2.x -= PS * dt;
        if (keys.down('ArrowRight')) p2.x += PS * dt;
        if (keys.down('ArrowUp')) p2.y -= PS * dt;
        if (keys.down('ArrowDown')) p2.y += PS * dt;
        p1.x = A.clamp(p1.x, L + p1.r, R - p1.r);
        p1.y = A.clamp(p1.y, H / 2 + 14 + p1.r, BOT - p1.r);
        p2.x = A.clamp(p2.x, L + p2.r, R - p2.r);
        p2.y = A.clamp(p2.y, TOP + p2.r, H / 2 - 14 - p2.r);
        p1.vx = (p1.x - ox1) / dt; p1.vy = (p1.y - oy1) / dt;
        p2.vx = (p2.x - ox2) / dt; p2.vy = (p2.y - oy2) / dt;

        if (state === 'serve') {
          serveT -= dt;
          if (serveT <= 0) serve();
        }

        if (state === 'play') {
          puck.x += puck.vx * dt;
          puck.y += puck.vy * dt;
          const damp = Math.exp(-0.28 * dt);
          puck.vx *= damp; puck.vy *= damp;

          if (puck.x - puck.r < L) { puck.x = L + puck.r; puck.vx = Math.abs(puck.vx); api.sfx('move'); }
          if (puck.x + puck.r > R) { puck.x = R - puck.r; puck.vx = -Math.abs(puck.vx); api.sfx('move'); }

          const inGoal = Math.abs(puck.x - W / 2) < GOAL / 2;
          if (puck.y - puck.r < TOP) {
            if (inGoal) goal(1);
            else { puck.y = TOP + puck.r; puck.vy = Math.abs(puck.vy); api.sfx('move'); }
          }
          if (puck.y + puck.r > BOT) {
            if (inGoal) goal(2);
            else { puck.y = BOT - puck.r; puck.vy = -Math.abs(puck.vy); api.sfx('move'); }
          }

          if (state === 'play') {
            collidePaddle(p1);
            collidePaddle(p2);
          }

          const sp = Math.hypot(puck.vx, puck.vy);
          if (sp < 24) {
            restT += dt;
            if (restT > 1.6) {
              const a = A.rand(0, Math.PI * 2);
              puck.vx = Math.cos(a) * 170;
              puck.vy = Math.sin(a) * 170;
              restT = 0;
            }
          } else restT = 0;
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#081726');
        bg.addColorStop(0.5, '#06111c');
        bg.addColorStop(1, '#081726');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // rink
        const rg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 420);
        rg.addColorStop(0, 'rgba(56,189,248,0.10)');
        rg.addColorStop(1, 'rgba(56,189,248,0.02)');
        ctx.fillStyle = rg;
        A.roundRect(ctx, L, TOP, R - L, BOT - TOP, 18);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56,189,248,0.35)';
        ctx.lineWidth = 2;
        A.roundRect(ctx, L, TOP, R - L, BOT - TOP, 18);
        ctx.stroke();

        // center line + circle
        ctx.strokeStyle = 'rgba(56,189,248,0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(L, H / 2); ctx.lineTo(R, H / 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(W / 2, H / 2, 62, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(W / 2, H / 2, 6, 0, Math.PI * 2); ctx.stroke();

        // goals
        ctx.save();
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(34,211,238,0.55)';
        ctx.fillRect(W / 2 - GOAL / 2, TOP - 5, GOAL, 8);
        ctx.restore();
        ctx.save();
        ctx.shadowColor = '#f472b6';
        ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(244,114,182,0.55)';
        ctx.fillRect(W / 2 - GOAL / 2, BOT - 3, GOAL, 8);
        ctx.restore();

        // big scores
        ctx.textAlign = 'center';
        ctx.font = '900 76px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(52,211,153,0.10)';
        ctx.fillText(String(s1), W / 2, BOT - 26);
        ctx.fillStyle = 'rgba(244,114,182,0.10)';
        ctx.fillText(String(s2), W / 2, TOP + 84);
        ctx.font = '800 11px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(52,211,153,0.55)';
        ctx.fillText('P1 · WASD', W / 2, H - 12);
        ctx.fillStyle = 'rgba(244,114,182,0.55)';
        ctx.fillText('P2 · ARROWS', W / 2, 20);
        ctx.textAlign = 'left';

        // puck trail
        for (let i = 0; i < 4; i++) {
          ctx.globalAlpha = 0.05 * (4 - i);
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.arc(puck.x - puck.vx * 0.012 * i, puck.y - puck.vy * 0.012 * i, puck.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // puck
        ctx.save();
        ctx.shadowColor = 'rgba(226,232,240,0.7)';
        ctx.shadowBlur = 16;
        const pg = ctx.createRadialGradient(puck.x - 4, puck.y - 5, 2, puck.x, puck.y, puck.r);
        pg.addColorStop(0, '#f8fafc');
        pg.addColorStop(0.5, '#94a3b8');
        pg.addColorStop(1, '#1e293b');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(puck.x, puck.y, puck.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(34,211,238,0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(puck.x, puck.y, puck.r - 5, 0, Math.PI * 2); ctx.stroke();

        // mallets
        for (const p of [p1, p2]) {
          ctx.save();
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 18;
          const g = ctx.createRadialGradient(p.x - 6, p.y - 7, 3, p.x, p.y, p.r);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.3, p.color);
          g.addColorStop(1, 'rgba(0,0,0,0.5)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(0,0,0,0.4)';
          ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
        }

        if (message && (state === 'serve' || state === 'play')) {
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(226,232,240,0.75)';
          ctx.font = '900 22px "Segoe UI", sans-serif';
          ctx.fillText(message, W / 2, H / 2 - 96);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,8,14,0.74)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = winner === 1 ? '#34d399' : '#f472b6';
          ctx.font = '900 44px "Segoe UI", sans-serif';
          ctx.fillText(winner === 1 ? 'P1 WINS!' : 'P2 WINS!', W / 2, H / 2 - 20);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText(s1 + ' – ' + s2, W / 2, H / 2 + 20);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space for a rematch', W / 2, H / 2 + 58);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });
})();
