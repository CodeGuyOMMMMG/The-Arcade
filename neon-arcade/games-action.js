/* NEON ARCADE — action games */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     SNAKE
     ============================================================ */
  A.register({
    id: 'snake',
    name: 'Snake',
    emoji: '🐍',
    cat: 'Action',
    blurb: 'Eat. Grow. Do not bite yourself.',
    glow: '#34d399',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const view = api.canvas(480, 480);
      const ctx = view.ctx;
      const COLS = 20, ROWS = 20, CELL = 24;
      const keys = api.keys();

      let snake, dir, nextDir, food, acc, step, score, state, particles, time, newBest;

      function spawnFood() {
        const free = [];
        for (let y = 0; y < ROWS; y++) {
          for (let x = 0; x < COLS; x++) {
            if (!snake.some(s => s.x === x && s.y === y)) free.push({ x, y });
          }
        }
        return free.length ? A.pick(free) : null;
      }

      function hud() {
        api.hud('Score <b class="hud-score">' + score + '</b> · Length <b>' + snake.length + '</b>');
      }

      function reset() {
        snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
        dir = { x: 1, y: 0 };
        nextDir = { x: 1, y: 0 };
        food = spawnFood();
        acc = 0;
        step = 0.125;
        score = 0;
        state = 'ready';
        particles = [];
        time = 0;
        newBest = false;
        hud();
      }

      function burst(cx, cy) {
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = A.rand(30, 130);
          particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, max: 0.5, color: Math.random() < 0.5 ? '#f87171' : '#fbbf24' });
        }
      }

      function die() {
        state = 'over';
        api.sfx('lose');
        newBest = api.submit(score);
        hud();
      }

      function tick() {
        dir = nextDir;
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) return die();
        const eats = food && head.x === food.x && head.y === food.y;
        const body = eats ? snake : snake.slice(0, -1);
        if (body.some(s => s.x === head.x && s.y === head.y)) return die();
        snake.unshift(head);
        if (eats) {
          score += 10;
          api.sfx('eat');
          burst(head.x * CELL + CELL / 2, head.y * CELL + CELL / 2);
          step = Math.max(0.065, step * 0.968);
          food = spawnFood();
          if (!food) { state = 'won'; newBest = api.submit(score); api.sfx('win'); }
          hud();
        } else {
          snake.pop();
        }
      }

      const dirs = [
        ['ArrowUp', 'KeyW', { x: 0, y: -1 }],
        ['ArrowDown', 'KeyS', { x: 0, y: 1 }],
        ['ArrowLeft', 'KeyA', { x: -1, y: 0 }],
        ['ArrowRight', 'KeyD', { x: 1, y: 0 }]
      ];

      api.pointer(view, {
        down: p => {
          if (state === 'ready') state = 'playing';
          else if (state === 'over' || state === 'won') reset();
          view._swipe = p;
        },
        up: p => {
          const start = view._swipe;
          view._swipe = null;
          if (!start) return;
          const dx = p.x - start.x, dy = p.y - start.y;
          if (Math.hypot(dx, dy) < 22) return;
          const d = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
          if (d.x !== -dir.x || d.y !== -dir.y) nextDir = d;
          if (state !== 'playing') state = 'playing';
        }
      });

      reset();

      api.loop(dt => {
        time += dt;

        for (const [k1, k2, d] of dirs) {
          if (keys.hit(k1) || keys.hit(k2)) {
            if (state === 'ready') state = 'playing';
            if (d.x !== -dir.x || d.y !== -dir.y) nextDir = d;
          }
        }
        if ((state === 'over' || state === 'won') && (keys.hit('Space') || keys.hit('Enter'))) reset();

        if (state === 'playing') {
          acc += dt;
          while (acc >= step) {
            acc -= step;
            tick();
            if (state !== 'playing') break;
          }
        }

        for (const p of particles) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vx *= 0.92; p.vy *= 0.92;
          p.life -= dt;
        }
        particles = particles.filter(p => p.life > 0);

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, 480);
        bg.addColorStop(0, '#0a1220');
        bg.addColorStop(1, '#071019');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 480, 480);

        ctx.strokeStyle = 'rgba(255,255,255,0.035)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= COLS; x++) {
          ctx.beginPath(); ctx.moveTo(x * CELL + 0.5, 0); ctx.lineTo(x * CELL + 0.5, 480); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, x * CELL + 0.5); ctx.lineTo(480, x * CELL + 0.5); ctx.stroke();
        }

        if (food) {
          const fx = food.x * CELL + CELL / 2;
          const fy = food.y * CELL + CELL / 2;
          const bob = Math.sin(time * 4) * 1.5;
          ctx.save();
          ctx.shadowColor = 'rgba(248,113,113,0.9)';
          ctx.shadowBlur = 16;
          ctx.fillStyle = '#f87171';
          ctx.beginPath(); ctx.arc(fx, fy + bob, 8.5, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath(); ctx.ellipse(fx + 6, fy - 8 + bob, 3.5, 2, 0.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.beginPath(); ctx.arc(fx - 3, fy - 3 + bob, 2, 0, Math.PI * 2); ctx.fill();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        const n = snake.length;
        for (let i = n - 1; i >= 0; i--) {
          const s = snake[i];
          const t = i / Math.max(1, n - 1);
          const hue = 150 - t * 55;
          ctx.fillStyle = 'hsl(' + hue + ' 75% ' + (52 - t * 14) + '%)';
          if (i === 0) {
            ctx.shadowColor = 'rgba(52,211,153,0.75)';
            ctx.shadowBlur = 14;
          }
          const pad = i === 0 ? 1.5 : 2.5;
          A.roundRect(ctx, s.x * CELL + pad, s.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, i === 0 ? 8 : 6);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // eyes on head
        const head = snake[0];
        const hx = head.x * CELL + CELL / 2;
        const hy = head.y * CELL + CELL / 2;
        const ex = dir.y !== 0 ? 5 : 4, ey = dir.x !== 0 ? 5 : 4;
        const ox = dir.x * 3, oy = dir.y * 3;
        ctx.fillStyle = '#04120c';
        ctx.beginPath(); ctx.arc(hx - ex + ox, hy - ey + oy, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(hx + ex + ox, hy + ey + oy, 2.4, 0, Math.PI * 2); ctx.fill();

        // overlays
        if (state !== 'playing') {
          ctx.fillStyle = 'rgba(4,8,15,0.68)';
          ctx.fillRect(0, 0, 480, 480);
          ctx.textAlign = 'center';
          if (state === 'ready') {
            ctx.fillStyle = '#eef2ff';
            ctx.font = '900 34px "Segoe UI", sans-serif';
            ctx.fillText('SNAKE', 240, 210);
            ctx.fillStyle = '#8b93ad';
            ctx.font = '600 15px "Segoe UI", sans-serif';
            ctx.fillText('Arrows / WASD · or swipe', 240, 244);
            ctx.fillStyle = '#22d3ee';
            ctx.font = '700 14px "Segoe UI", sans-serif';
            ctx.fillText('Press a direction to start', 240, 282);
          } else {
            ctx.fillStyle = state === 'won' ? '#34d399' : '#fb7185';
            ctx.font = '900 36px "Segoe UI", sans-serif';
            ctx.fillText(state === 'won' ? 'PERFECT!' : 'GAME OVER', 240, 200);
            ctx.fillStyle = '#eef2ff';
            ctx.font = '800 22px "Segoe UI", sans-serif';
            ctx.fillText('Score  ' + score, 240, 240);
            if (newBest) {
              ctx.fillStyle = '#fbbf24';
              ctx.font = '800 15px "Segoe UI", sans-serif';
              ctx.fillText('★ NEW BEST ★', 240, 268);
            }
            ctx.fillStyle = '#8b93ad';
            ctx.font = '600 14px "Segoe UI", sans-serif';
            ctx.fillText('Tap or press Space to play again', 240, 306);
          }
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     PONG
     ============================================================ */
  A.register({
    id: 'pong',
    name: 'Pong',
    emoji: '🏓',
    cat: 'Action',
    blurb: 'The original beef. First to 7 wins.',
    glow: '#22d3ee',
    fmtBest: v => v + ' rally',
    mount(root, api) {
      const W = 640, H = 400;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const PW = 12, PH = 78;
      const player = { x: 24, y: H / 2 - PH / 2 };
      const ai = { x: W - 24 - PW, y: H / 2 - PH / 2 };
      const ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 8 };
      const scores = [0, 0];
      const TARGET = 7;
      let state = 'serve';
      let serveTimer = 0.8;
      let serveDir = 1;
      let rally = 0, maxRally = 0;
      let trail = [];
      let time = 0;
      let newBest = false;
      let flash = 0;

      function hud() {
        api.hud('YOU <b class="hud-score">' + scores[0] + '</b> · CPU <b>' + scores[1] + '</b> · First to ' + TARGET);
      }

      function resetMatch() {
        scores[0] = scores[1] = 0;
        rally = 0; maxRally = 0;
        newBest = false;
        state = 'serve';
        serveTimer = 0.9;
        serveDir = Math.random() < 0.5 ? 1 : -1;
        ball.x = W / 2; ball.y = H / 2; ball.vx = 0; ball.vy = 0;
        trail = [];
        player.y = H / 2 - PH / 2;
        ai.y = H / 2 - PH / 2;
        hud();
      }

      function serve() {
        const angle = A.rand(-0.5, 0.5);
        const speed = 340;
        ball.vx = Math.cos(angle) * speed * serveDir;
        ball.vy = Math.sin(angle) * speed;
        state = 'play';
      }

      function point(who) {
        scores[who]++;
        api.sfx(who === 0 ? 'coin' : 'hit');
        rally = 0;
        flash = 1;
        if (scores[0] >= TARGET || scores[1] >= TARGET) {
          state = 'over';
          api.sfx(scores[0] >= TARGET ? 'win' : 'lose');
          newBest = api.submit(maxRally);
        } else {
          state = 'serve';
          serveTimer = 0.8;
          serveDir = who === 0 ? 1 : -1;
          ball.x = W / 2; ball.y = H / 2; ball.vx = 0; ball.vy = 0;
        }
        hud();
      }

      api.pointer(view, {
        move: p => { player.y = A.clamp(p.y - PH / 2, 0, H - PH); },
        down: p => {
          if (state === 'over') resetMatch();
          player.y = A.clamp(p.y - PH / 2, 0, H - PH);
        }
      });

      api.loop(dt => {
        time += dt;
        flash = Math.max(0, flash - dt * 3);

        if (state === 'over') {
          if (keys.hit('Space') || keys.hit('Enter')) resetMatch();
        }

        const pSpeed = 520;
        if (keys.down('ArrowUp') || keys.down('KeyW')) player.y -= pSpeed * dt;
        if (keys.down('ArrowDown') || keys.down('KeyS')) player.y += pSpeed * dt;
        player.y = A.clamp(player.y, 0, H - PH);

        if (state === 'serve') {
          serveTimer -= dt;
          if (serveTimer <= 0) serve();
        }

        if (state === 'play') {
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          if (ball.y - ball.r < 0 && ball.vy < 0) { ball.y = ball.r; ball.vy *= -1; api.sfx('move'); }
          if (ball.y + ball.r > H && ball.vy > 0) { ball.y = H - ball.r; ball.vy *= -1; api.sfx('move'); }

          // player paddle
          if (ball.vx < 0 && ball.x - ball.r <= player.x + PW && ball.x + ball.r >= player.x &&
              ball.y + ball.r >= player.y && ball.y - ball.r <= player.y + PH) {
            ball.x = player.x + PW + ball.r;
            const rel = A.clamp((ball.y - (player.y + PH / 2)) / (PH / 2), -1, 1);
            const speed = Math.min(Math.hypot(ball.vx, ball.vy) * 1.055, 520);
            const ang = rel * Math.PI / 3;
            ball.vx = Math.cos(ang) * speed;
            ball.vy = Math.sin(ang) * speed;
            rally++; maxRally = Math.max(maxRally, rally);
            api.sfx('paddle');
          }
          // ai paddle
          if (ball.vx > 0 && ball.x + ball.r >= ai.x && ball.x - ball.r <= ai.x + PW &&
              ball.y + ball.r >= ai.y && ball.y - ball.r <= ai.y + PH) {
            ball.x = ai.x - ball.r;
            const rel = A.clamp((ball.y - (ai.y + PH / 2)) / (PH / 2), -1, 1);
            const speed = Math.min(Math.hypot(ball.vx, ball.vy) * 1.055, 520);
            const ang = rel * Math.PI / 3;
            ball.vx = -Math.cos(ang) * speed;
            ball.vy = Math.sin(ang) * speed;
            rally++; maxRally = Math.max(maxRally, rally);
            api.sfx('paddle');
          }

          // ai movement
          const target = ball.vx > 0 ? ball.y : H / 2;
          const aiSpeed = 310;
          const diff = target - (ai.y + PH / 2);
          ai.y += A.clamp(diff, -aiSpeed * dt, aiSpeed * dt);
          ai.y = A.clamp(ai.y, 0, H - PH);

          if (ball.x < -30) point(1);
          else if (ball.x > W + 30) point(0);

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

        ctx.strokeStyle = 'rgba(34,211,238,0.10)';
        ctx.lineWidth = 1;
        for (let x = 40; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

        ctx.fillStyle = 'rgba(255,255,255,' + (0.06 + flash * 0.06) + ')';
        ctx.font = '900 92px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(scores[0]), W / 4, 120);
        ctx.fillText(String(scores[1]), W * 3 / 4, 120);

        // center line
        ctx.setLineDash([8, 14]);
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
        ctx.setLineDash([]);

        // labels
        ctx.font = '800 12px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(34,211,238,0.7)';
        ctx.fillText('YOU', W / 4, 150);
        ctx.fillStyle = 'rgba(244,114,182,0.7)';
        ctx.fillText('CPU', W * 3 / 4, 150);

        // paddles
        ctx.shadowColor = 'rgba(34,211,238,0.8)'; ctx.shadowBlur = 18;
        ctx.fillStyle = '#22d3ee';
        A.roundRect(ctx, player.x, player.y, PW, PH, 6); ctx.fill();
        ctx.shadowColor = 'rgba(244,114,182,0.8)';
        ctx.fillStyle = '#f472b6';
        A.roundRect(ctx, ai.x, ai.y, PW, PH, 6); ctx.fill();
        ctx.shadowBlur = 0;

        // trail
        for (let i = trail.length - 1; i >= 0; i--) {
          const t = trail[i];
          ctx.globalAlpha = (1 - i / trail.length) * 0.2;
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath(); ctx.arc(t.x, t.y, ball.r * (1 - i / trail.length * 0.6), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        if (state !== 'over') {
          ctx.shadowColor = 'rgba(255,255,255,0.9)'; ctx.shadowBlur = 18;
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }

        if (state === 'serve' && state !== 'over') {
          ctx.fillStyle = 'rgba(139,147,173,0.8)';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('get ready…', W / 2, H - 26);
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,8,15,0.7)';
          ctx.fillRect(0, 0, W, H);
          const won = scores[0] >= TARGET;
          ctx.fillStyle = won ? '#34d399' : '#fb7185';
          ctx.font = '900 44px "Segoe UI", sans-serif';
          ctx.fillText(won ? 'YOU WIN!' : 'CPU WINS', W / 2, H / 2 - 24);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 20px "Segoe UI", sans-serif';
          ctx.fillText(scores[0] + ' – ' + scores[1], W / 2, H / 2 + 20);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ Best rally: ' + maxRally + ' ★', W / 2, H / 2 + 50);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space for a rematch', W / 2, H / 2 + 82);
        }

        ctx.textAlign = 'left';
        keys.end();
      });

      resetMatch();
    }
  });

  /* ============================================================
     BREAKOUT
     ============================================================ */
  A.register({
    id: 'breakout',
    name: 'Breakout',
    emoji: '🧱',
    cat: 'Action',
    blurb: 'Bounce, smash, repeat.',
    glow: '#fbbf24',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 640, H = 520;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const paddle = { w: 112, h: 14, x: W / 2 - 56, y: H - 36, speed: 640 };
      const ball = { x: W / 2, y: H - 70, r: 8, vx: 0, vy: 0 };
      const BCOLS = 10, BROWS = 6, MARGIN = 32, TOP = 66, GAP = 6, BH = 22;
      const BW = (W - MARGIN * 2 - GAP * (BCOLS - 1)) / BCOLS;
      const palette = ['#f472b6', '#fb7185', '#fbbf24', '#34d399', '#22d3ee', '#8b5cf6'];

      let bricks = [], lives = 3, score = 0, level = 1, state = 'serve';
      let particles = [], trail = [], time = 0, newBest = false;

      function hud() {
        api.hud('Score <b class="hud-score">' + score + '</b> · Level <b>' + level + '</b> · Lives <b class="hud-lives">' + '♥'.repeat(Math.max(0, lives)) + '</b>');
      }

      function buildBricks() {
        bricks = [];
        for (let r = 0; r < BROWS; r++) {
          for (let c = 0; c < BCOLS; c++) {
            if (level > 1 && Math.random() < Math.min(0.16, 0.03 * level)) continue;
            const hp = level > 2 && r === 0 ? 2 : 1;
            bricks.push({
              x: MARGIN + c * (BW + GAP),
              y: TOP + r * (BH + GAP),
              w: BW, h: BH, hp, maxHp: hp,
              color: palette[r % palette.length]
            });
          }
        }
      }

      function resetBall() {
        ball.x = paddle.x + paddle.w / 2;
        ball.y = paddle.y - 16;
        ball.vx = 0; ball.vy = 0;
        trail = [];
        state = 'serve';
      }

      function startGame() {
        score = 0; lives = 3; level = 1; newBest = false;
        paddle.x = W / 2 - paddle.w / 2;
        buildBricks();
        resetBall();
        hud();
      }

      function launch() {
        if (state !== 'serve') return;
        const sp = 365 + level * 14;
        const ang = A.rand(-0.4, 0.4);
        ball.vx = Math.sin(ang) * sp;
        ball.vy = -Math.cos(ang) * sp;
        state = 'playing';
        api.sfx('jump');
      }

      function burst(x, y, color, n) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = A.rand(30, 170);
          particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: A.rand(0.3, 0.7), max: 0.7, color, size: A.rand(2, 5) });
        }
      }

      function loseLife() {
        lives--;
        api.sfx('lose');
        hud();
        if (lives <= 0) {
          state = 'over';
          newBest = api.submit(score);
        } else {
          resetBall();
        }
      }

      function stepBall(dt) {
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;

        if (ball.x - ball.r < 0 && ball.vx < 0) { ball.x = ball.r; ball.vx *= -1; api.sfx('move'); }
        if (ball.x + ball.r > W && ball.vx > 0) { ball.x = W - ball.r; ball.vx *= -1; api.sfx('move'); }
        if (ball.y - ball.r < 0 && ball.vy < 0) { ball.y = ball.r; ball.vy *= -1; api.sfx('move'); }

        // paddle
        if (ball.vy > 0 && ball.y + ball.r >= paddle.y && ball.y - ball.r <= paddle.y + paddle.h &&
            ball.x >= paddle.x - ball.r && ball.x <= paddle.x + paddle.w + ball.r) {
          ball.y = paddle.y - ball.r;
          const rel = A.clamp((ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2), -1, 1);
          const sp = Math.min(Math.hypot(ball.vx, ball.vy) * 1.02, 700);
          const ang = rel * Math.PI / 3;
          ball.vx = Math.sin(ang) * sp;
          ball.vy = -Math.cos(ang) * sp;
          api.sfx('paddle');
        }

        // bricks
        for (let i = bricks.length - 1; i >= 0; i--) {
          const b = bricks[i];
          const nx = A.clamp(ball.x, b.x, b.x + b.w);
          const ny = A.clamp(ball.y, b.y, b.y + b.h);
          const dx = ball.x - nx, dy = ball.y - ny;
          if (dx * dx + dy * dy > ball.r * ball.r) continue;
          const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
          const ox = (b.w / 2 + ball.r) - Math.abs(ball.x - cx);
          const oy = (b.h / 2 + ball.r) - Math.abs(ball.y - cy);
          if (ox < oy) {
            ball.vx *= -1;
            ball.x += ball.x < cx ? -ox : ox;
          } else {
            ball.vy *= -1;
            ball.y += ball.y < cy ? -oy : oy;
          }
          b.hp--;
          if (b.hp <= 0) {
            burst(cx, cy, b.color, 12);
            bricks.splice(i, 1);
            score += 10 * level;
            api.sfx('brick');
          } else {
            api.sfx('hit');
          }
          hud();
          if (!bricks.length) {
            level++;
            score += 100;
            api.sfx('win');
            buildBricks();
            resetBall();
            hud();
          }
          break;
        }

        if (state === 'playing' && ball.y - ball.r > H) loseLife();
      }

      api.pointer(view, {
        down: p => {
          paddle.x = A.clamp(p.x - paddle.w / 2, 0, W - paddle.w);
          if (state === 'serve') launch();
          else if (state === 'over') startGame();
        },
        move: p => {
          paddle.x = A.clamp(p.x - paddle.w / 2, 0, W - paddle.w);
        }
      });

      startGame();

      api.loop(dt => {
        time += dt;
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) startGame();
        if (state === 'serve' && (keys.hit('Space') || keys.hit('Enter'))) launch();

        if (keys.down('ArrowLeft') || keys.down('KeyA')) paddle.x -= paddle.speed * dt;
        if (keys.down('ArrowRight') || keys.down('KeyD')) paddle.x += paddle.speed * dt;
        paddle.x = A.clamp(paddle.x, 0, W - paddle.w);

        if (state === 'serve') {
          ball.x = paddle.x + paddle.w / 2;
          ball.y = paddle.y - 16;
        }

        if (state === 'playing') {
          const speed = Math.hypot(ball.vx, ball.vy);
          const steps = Math.max(1, Math.ceil(speed * dt / 6));
          for (let i = 0; i < steps; i++) {
            if (state !== 'playing') break;
            stepBall(dt / steps);
          }
          trail.unshift({ x: ball.x, y: ball.y });
          if (trail.length > 10) trail.pop();
        } else {
          trail.length = 0;
        }

        for (const p of particles) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy += 220 * dt;
          p.vx *= 0.98;
          p.life -= dt;
        }
        particles = particles.filter(p => p.life > 0);

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a1020');
        bg.addColorStop(1, '#080b14');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(251,191,36,0.05)';
        ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 32) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }

        for (const b of bricks) {
          ctx.save();
          ctx.shadowColor = b.color;
          ctx.shadowBlur = b.hp > 1 ? 16 : 7;
          const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
          g.addColorStop(0, b.color);
          g.addColorStop(1, 'rgba(0,0,0,0.35)');
          ctx.fillStyle = g;
          A.roundRect(ctx, b.x, b.y, b.w, b.h, 6);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          A.roundRect(ctx, b.x + 3, b.y + 3, b.w - 6, 3, 2);
          ctx.fill();
          if (b.hp > 1) {
            ctx.strokeStyle = 'rgba(255,255,255,0.55)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(b.x + b.w * 0.3, b.y + 4);
            ctx.lineTo(b.x + b.w * 0.42, b.y + b.h / 2);
            ctx.lineTo(b.x + b.w * 0.3, b.y + b.h - 4);
            ctx.stroke();
          }
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;

        for (let i = trail.length - 1; i >= 0; i--) {
          const t = trail[i];
          ctx.globalAlpha = (1 - i / trail.length) * 0.25;
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath(); ctx.arc(t.x, t.y, ball.r * (1 - i / trail.length * 0.7), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.save();
        ctx.shadowColor = 'rgba(255,255,255,0.85)';
        ctx.shadowBlur = 20;
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        const pg = ctx.createLinearGradient(paddle.x, 0, paddle.x + paddle.w, 0);
        pg.addColorStop(0, '#22d3ee');
        pg.addColorStop(0.5, '#8b5cf6');
        pg.addColorStop(1, '#f472b6');
        ctx.save();
        ctx.shadowColor = 'rgba(139,92,246,0.8)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = pg;
        A.roundRect(ctx, paddle.x, paddle.y, paddle.w, paddle.h, 7);
        ctx.fill();
        ctx.restore();

        if (state === 'serve') {
          ctx.fillStyle = 'rgba(139,147,173,0.95)';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Tap or press Space to launch', W / 2, H / 2 + 34);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,8,15,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('GAME OVER', W / 2, H / 2 - 34);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText('Score  ' + score, W / 2, H / 2 + 6);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '800 16px "Segoe UI", sans-serif';
          ctx.fillText('Level ' + level + (newBest ? '  ·  ★ NEW BEST ★' : ''), W / 2, H / 2 + 36);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space to play again', W / 2, H / 2 + 72);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     SKY HOPPER (flappy)
     ============================================================ */
  A.register({
    id: 'sky-hopper',
    name: 'Sky Hopper',
    emoji: '🐤',
    cat: 'Action',
    blurb: 'Flap through the pipes. Gravity is a hater.',
    glow: '#38bdf8',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 420, H = 620, GROUND = 88;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const bird = { x: 104, y: H / 2, r: 15, vy: 0, rot: 0, wing: 0 };
      const GRAV = 1500, FLAP = -420;
      let pipes = [], clouds = [], hills = [], score = 0, state = 'ready';
      let time = 0, overAt = 0, speed = 165, newBest = false, flash = 0;

      for (let i = 0; i < 7; i++) clouds.push({ x: A.rand(0, W), y: A.rand(30, 300), s: A.rand(0.6, 1.5), sp: A.rand(6, 18) });
      for (let i = 0; i < 5; i++) hills.push({ x: i * 110, y: H - GROUND, w: A.rand(130, 220), h: A.rand(50, 120) });

      function reset() {
        pipes = [];
        score = 0;
        bird.y = H / 2;
        bird.vy = 0;
        bird.rot = 0;
        speed = 165;
        state = 'ready';
        newBest = false;
        spawnPipe(W + 150);
      }

      function spawnPipe(x) {
        const gapH = Math.max(126, 150 - score * 1.5);
        const margin = 78;
        const gapY = A.rand(margin, H - GROUND - gapH - margin);
        pipes.push({ x, gapY, gapH, w: 72, scored: false });
      }

      function flap() {
        if (state === 'ready') { state = 'playing'; api.sfx('flap'); }
        else if (state === 'over') {
          if (time - overAt > 0.45) {
            reset();
            state = 'playing';
            bird.vy = FLAP;
          }
          return;
        }
        if (state === 'playing') {
          bird.vy = FLAP;
          bird.wing = 1;
          api.sfx('flap');
        }
      }

      function circleRect(cx, cy, r, rx, ry, rw, rh) {
        const nx = A.clamp(cx, rx, rx + rw);
        const ny = A.clamp(cy, ry, ry + rh);
        const dx = cx - nx, dy = cy - ny;
        return dx * dx + dy * dy < r * r;
      }

      function die() {
        if (state !== 'playing') return;
        state = 'over';
        overAt = time;
        flash = 1;
        api.sfx('lose');
        newBest = api.submit(score);
      }

      api.pointer(view, { down: () => flap() });
      api.onKey(e => {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Enter') {
          if (!e.repeat) flap();
        }
      });

      reset();

      api.loop(dt => {
        time += dt;
        flash = Math.max(0, flash - dt * 2.5);
        bird.wing = Math.max(0, bird.wing - dt * 5);

        if (state === 'ready') {
          bird.y = H / 2 + Math.sin(time * 3) * 9;
        }

        if (state === 'playing') {
          speed = 170 + Math.min(100, score * 3.2);
          bird.vy += GRAV * dt;
          bird.y += bird.vy * dt;
          bird.rot = A.clamp(bird.vy / 650, -0.5, 1.05);

          if (bird.y - bird.r < 0) {
            bird.y = bird.r;
            bird.vy = Math.max(bird.vy, 0);
          }

          for (const p of pipes) {
            p.x -= speed * dt;
            if (!p.scored && p.x + p.w < bird.x) {
              p.scored = true;
              score++;
              api.sfx('coin');
            }
            if (circleRect(bird.x, bird.y, bird.r - 2, p.x, 0, p.w, p.gapY) ||
                circleRect(bird.x, bird.y, bird.r - 2, p.x, p.gapY + p.gapH, p.w, H - GROUND - p.gapY - p.gapH)) {
              die();
            }
          }
          pipes = pipes.filter(p => p.x + p.w > -20);
          if (!pipes.length || pipes[pipes.length - 1].x < W - 235) spawnPipe(W + 40);

          if (bird.y + bird.r >= H - GROUND) {
            bird.y = H - GROUND - bird.r;
            die();
          }
        } else if (state === 'over') {
          bird.vy += GRAV * dt;
          bird.y = Math.min(H - GROUND - bird.r, bird.y + bird.vy * dt);
          bird.rot = Math.min(1.3, bird.rot + dt * 3);
        }

        for (const c of clouds) {
          c.x -= c.sp * dt * (state === 'playing' ? 1.6 : 1);
          if (c.x < -90) { c.x = W + 60; c.y = A.rand(30, 300); c.s = A.rand(0.6, 1.5); }
        }
        for (const h of hills) {
          h.x -= speed * 0.25 * dt;
          if (h.x + h.w < 0) { h.x = W + A.rand(0, 80); h.h = A.rand(50, 120); h.w = A.rand(130, 220); }
        }

        /* ---------- draw ---------- */
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#1b1035');
        sky.addColorStop(0.55, '#3b1f52');
        sky.addColorStop(1, '#ff8a5c');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // sun
        ctx.save();
        ctx.shadowColor = 'rgba(255,180,110,0.9)';
        ctx.shadowBlur = 60;
        ctx.fillStyle = '#ffd9a0';
        ctx.beginPath(); ctx.arc(W * 0.72, H - GROUND - 150, 46, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        for (const c of clouds) {
          ctx.fillStyle = 'rgba(255,255,255,0.10)';
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, 46 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
          ctx.ellipse(c.x + 26 * c.s, c.y - 8 * c.s, 30 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
          ctx.ellipse(c.x - 28 * c.s, c.y + 2 * c.s, 26 * c.s, 11 * c.s, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const h of hills) {
          ctx.fillStyle = 'rgba(40,22,60,0.65)';
          ctx.beginPath();
          ctx.ellipse(h.x + h.w / 2, h.y + 30, h.w / 2, h.h, 0, Math.PI, Math.PI * 2);
          ctx.fill();
        }

        for (const p of pipes) {
          const pg = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
          pg.addColorStop(0, '#1f9d63');
          pg.addColorStop(0.35, '#4ade80');
          pg.addColorStop(0.7, '#22c55e');
          pg.addColorStop(1, '#166534');
          ctx.fillStyle = pg;
          ctx.fillRect(p.x, 0, p.w, p.gapY);
          ctx.fillRect(p.x, p.gapY + p.gapH, p.w, H - GROUND - p.gapY - p.gapH);
          // caps
          ctx.fillStyle = '#34d399';
          A.roundRect(ctx, p.x - 5, p.gapY - 20, p.w + 10, 20, 5); ctx.fill();
          A.roundRect(ctx, p.x - 5, p.gapY + p.gapH, p.w + 10, 20, 5); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.fillRect(p.x + 8, 0, 6, p.gapY - 18);
          ctx.fillRect(p.x + 8, p.gapY + p.gapH + 22, 6, H - GROUND - p.gapY - p.gapH - 22);
        }

        // ground
        const gr = ctx.createLinearGradient(0, H - GROUND, 0, H);
        gr.addColorStop(0, '#2b1c3d');
        gr.addColorStop(1, '#140d1f');
        ctx.fillStyle = gr;
        ctx.fillRect(0, H - GROUND, W, GROUND);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        for (let x = -(time * 60 % 32); x < W; x += 32) {
          ctx.fillRect(x, H - GROUND, 16, 4);
        }
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(0, H - GROUND, W, 4);

        // bird
        ctx.save();
        ctx.translate(bird.x, bird.y);
        ctx.rotate(bird.rot);
        ctx.shadowColor = 'rgba(250,204,21,0.7)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.ellipse(0, 0, 17, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        // belly
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.ellipse(-2, 4, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
        // wing
        const wingLift = bird.wing * 7;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.ellipse(-8, 2 + wingLift, 8, 5, -0.4 - bird.wing * 0.5, 0, Math.PI * 2); ctx.fill();
        // eye
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(6, -5, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.beginPath(); ctx.arc(8, -5, 2.4, 0, Math.PI * 2); ctx.fill();
        // beak
        ctx.fillStyle = '#fb923c';
        ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(24, 2); ctx.lineTo(15, 5); ctx.closePath(); ctx.fill();
        ctx.restore();

        // score
        ctx.textAlign = 'center';
        ctx.font = '900 52px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 12;
        ctx.fillText(String(score), W / 2, 86);
        ctx.shadowBlur = 0;

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(10,8,20,0.55)';
          A.roundRect(ctx, W / 2 - 140, H / 2 - 58, 280, 116, 18); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '900 28px "Segoe UI", sans-serif';
          ctx.fillText('SKY HOPPER', W / 2, H / 2 - 16);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap, Space or ↑ to flap', W / 2, H / 2 + 14);
          ctx.fillStyle = '#a5b4fc';
          ctx.font = '800 13px "Segoe UI", sans-serif';
          ctx.fillText('Fly through the pipes', W / 2, H / 2 + 40);
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(8,6,16,0.62)';
          ctx.fillRect(0, 0, W, H);
          const medal = score >= 35 ? ['#fbbf24', 'GOLD'] : score >= 20 ? ['#cbd5e1', 'SILVER'] : score >= 10 ? ['#d97706', 'BRONZE'] : null;
          if (medal) {
            ctx.save();
            ctx.shadowColor = medal[0];
            ctx.shadowBlur = 26;
            ctx.strokeStyle = medal[0];
            ctx.lineWidth = 5;
            ctx.beginPath(); ctx.arc(W / 2, H / 2 - 86, 30, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
            ctx.fillStyle = medal[0];
            ctx.font = '900 13px "Segoe UI", sans-serif';
            ctx.fillText(medal[1], W / 2, H / 2 - 82);
          }
          ctx.fillStyle = '#fff';
          ctx.font = '900 34px "Segoe UI", sans-serif';
          ctx.fillText('GAME OVER', W / 2, H / 2 - 18);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText('Score  ' + score, W / 2, H / 2 + 18);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 46);
          }
          ctx.fillStyle = '#a8b0c5';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText(time - overAt > 0.45 ? 'Tap or press Space to retry' : '…', W / 2, H / 2 + 82);
        }

        ctx.textAlign = 'left';
        keys.end();
      });
    }
  });

  /* ============================================================
     STAR BLASTER
     ============================================================ */
  A.register({
    id: 'star-blaster',
    name: 'Star Blaster',
    emoji: '👾',
    cat: 'Action',
    blurb: 'Push back the invasion. Mind the bombs.',
    glow: '#a78bfa',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 640, H = 480;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const player = { x: W / 2, y: H - 54, w: 36, h: 24, speed: 350, cool: 0, inv: 0 };
      let bullets = [], bombs = [], enemies = [], particles = [];
      let score = 0, lives = 3, wave = 1, state = 'ready', dir = 1;
      let fireTimer = 1.1, time = 0, newBest = false, overAt = 0, pointerX = null;

      const stars = [];
      for (let i = 0; i < 80; i++) {
        stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.6 + 0.4, tw: Math.random() * Math.PI * 2 });
      }

      function hud() {
        api.hud('Score <b class="hud-score">' + score + '</b> · Wave <b>' + wave + '</b> · Lives <b class="hud-lives">' + '♥'.repeat(Math.max(0, lives)) + '</b>');
      }

      function spawnWave() {
        enemies = [];
        const cols = 8;
        const rows = Math.min(5, 3 + Math.floor(wave / 2));
        const startX = (W - (cols - 1) * 58) / 2 - 15;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            enemies.push({
              x: startX + c * 58, y: 62 + r * 42, w: 30, h: 22,
              alive: true, row: r, col: c, hue: 195 + r * 26
            });
          }
        }
        dir = 1;
        fireTimer = Math.max(0.45, 1.15 - wave * 0.1);
      }

      function reset() {
        score = 0; lives = 3; wave = 1;
        bullets = []; bombs = []; particles = [];
        player.x = W / 2;
        player.inv = 0;
        player.cool = 0;
        state = 'ready';
        newBest = false;
        spawnWave();
        hud();
      }

      function shoot() {
        if (player.cool > 0 || state !== 'playing') return;
        bullets.push({ x: player.x, y: player.y - 16, vy: -620 });
        player.cool = 0.15;
        api.sfx('pop');
      }

      function burst(x, y, color, n) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = A.rand(20, 170);
          particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: A.rand(0.25, 0.6), max: 0.6, color, size: A.rand(1.5, 3.5) });
        }
      }

      function hitPlayer() {
        if (player.inv > 0) return;
        lives--;
        player.inv = 1.7;
        api.sfx('boom');
        burst(player.x, player.y, '#fb7185', 18);
        hud();
        if (lives <= 0) {
          state = 'over';
          overAt = time;
          newBest = api.submit(score);
          api.sfx('lose');
        }
      }

      function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
        return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
      }

      api.pointer(view, {
        down: p => {
          pointerX = p.x;
          if (state === 'ready') { state = 'playing'; shoot(); }
          else if (state === 'over') { if (time - overAt > 0.4) reset(); }
          else shoot();
        },
        move: p => { pointerX = p.x; }
      });

      api.controls(keys, [
        { label: '◀', code: 'ArrowLeft', aria: 'Move left' },
        { label: '▶', code: 'ArrowRight', aria: 'Move right' },
        { label: '🔥', code: 'Space', aria: 'Fire' }
      ]);

      reset();

      api.loop(dt => {
        time += dt;
        player.cool = Math.max(0, player.cool - dt);
        player.inv = Math.max(0, player.inv - dt);

        if (state === 'ready' && (keys.hit('Space') || keys.hit('Enter'))) state = 'playing';
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter')) && time - overAt > 0.4) reset();

        if (state === 'playing') {
          // move
          let dx = 0;
          if (keys.down('ArrowLeft') || keys.down('KeyA')) dx -= 1;
          if (keys.down('ArrowRight') || keys.down('KeyD')) dx += 1;
          if (dx !== 0) pointerX = null;
          if (pointerX != null) {
            const target = A.clamp(pointerX, 26, W - 26);
            player.x += A.clamp(target - player.x, -player.speed * 1.6 * dt, player.speed * 1.6 * dt);
          }
          player.x += dx * player.speed * dt;
          player.x = A.clamp(player.x, 20, W - 20);

          if (keys.down('Space')) shoot();

          // formation
          const alive = enemies.filter(e => e.alive);
          if (alive.length) {
            let minX = Infinity, maxX = -Infinity;
            for (const e of alive) { minX = Math.min(minX, e.x); maxX = Math.max(maxX, e.x + e.w); }
            const speed = 24 + wave * 7;
            const step = dir * speed * dt;
            if ((dir > 0 && maxX + step > W - 18) || (dir < 0 && minX + step < 18)) {
              dir *= -1;
              for (const e of alive) e.y += 16;
            } else {
              for (const e of alive) e.x += step;
            }
            if (alive.some(e => e.y + e.h >= player.y - 8)) {
              state = 'over';
              overAt = time;
              newBest = api.submit(score);
              api.sfx('lose');
            }
          }

          // enemy fire
          fireTimer -= dt;
          if (fireTimer <= 0 && alive.length) {
            fireTimer = Math.max(0.35, 1.0 - wave * 0.07) * A.rand(0.7, 1.35);
            const shooter = A.pick(alive);
            bombs.push({ x: shooter.x + shooter.w / 2, y: shooter.y + shooter.h, r: 5, vy: 160 + wave * 20 });
          }

          // bullets
          for (const b of bullets) b.y += b.vy * dt;
          bullets = bullets.filter(b => b.y > -20);
          for (const b of bullets) {
            for (const e of enemies) {
              if (!e.alive) continue;
              if (b.x > e.x && b.x < e.x + e.w && b.y > e.y && b.y < e.y + e.h) {
                e.alive = false;
                b.dead = true;
                score += 100 + wave * 10;
                burst(e.x + e.w / 2, e.y + e.h / 2, 'hsl(' + e.hue + ' 90% 65%)', 12);
                api.sfx('boom');
                hud();
                break;
              }
            }
          }
          bullets = bullets.filter(b => !b.dead);
          if (!enemies.some(e => e.alive)) {
            wave++;
            score += 250;
            spawnWave();
            api.sfx('win');
            hud();
          }

          // bombs
          for (const b of bombs) b.y += b.vy * dt;
          bombs = bombs.filter(b => b.y < H + 20);
          for (const b of bombs) {
            if (aabb(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2, player.x - player.w / 2, player.y - player.h / 2, player.w, player.h)) {
              b.dead = true;
              hitPlayer();
            }
          }
          bombs = bombs.filter(b => !b.dead);

          // engine particles
          if (Math.random() < 0.5) {
            particles.push({ x: player.x + A.rand(-4, 4), y: player.y + 14, vx: A.rand(-20, 20), vy: A.rand(40, 100), life: 0.25, max: 0.25, color: '#22d3ee', size: 2 });
          }
        }

        for (const p of particles) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vx *= 0.97; p.vy *= 0.97;
          p.life -= dt;
        }
        particles = particles.filter(p => p.life > 0);

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0b0618');
        bg.addColorStop(0.6, '#120a24');
        bg.addColorStop(1, '#1a0c2a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (const s of stars) {
          ctx.globalAlpha = 0.35 + Math.sin(time * 2 + s.tw) * 0.3;
          ctx.fillStyle = '#c4b5fd';
          ctx.fillRect(s.x, s.y, s.s, s.s);
        }
        ctx.globalAlpha = 1;

        // enemies
        for (const e of enemies) {
          if (!e.alive) continue;
          const bob = Math.sin(time * 3 + e.col * 0.6 + e.row) * 2;
          const cx = e.x + e.w / 2, cy = e.y + e.h / 2 + bob;
          ctx.save();
          ctx.shadowColor = 'hsl(' + e.hue + ' 90% 60%)';
          ctx.shadowBlur = 12;
          ctx.fillStyle = 'hsl(' + e.hue + ' 78% 55%)';
          ctx.beginPath(); ctx.ellipse(cx, cy + 3, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'hsl(' + e.hue + ' 90% 72%)';
          ctx.beginPath(); ctx.arc(cx, cy - 3, 7, Math.PI, 0); ctx.fill();
          ctx.restore();
          ctx.fillStyle = '#0b0618';
          ctx.beginPath(); ctx.arc(cx - 4, cy + 2, 2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(cx + 4, cy + 2, 2, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'hsl(' + e.hue + ' 90% 70%)';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(cx - 10, cy + 7); ctx.lineTo(cx - 12, cy + 12); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx + 10, cy + 7); ctx.lineTo(cx + 12, cy + 12); ctx.stroke();
        }

        // bullets
        for (const b of bullets) {
          const g = ctx.createLinearGradient(b.x, b.y - 14, b.x, b.y + 4);
          g.addColorStop(0, 'rgba(34,211,238,0)');
          g.addColorStop(1, '#a5f3fc');
          ctx.strokeStyle = g;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(b.x, b.y - 14); ctx.lineTo(b.x, b.y + 2); ctx.stroke();
        }

        // bombs
        for (const b of bombs) {
          ctx.save();
          ctx.shadowColor = 'rgba(244,114,182,0.9)';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#f472b6';
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.beginPath(); ctx.arc(b.x - 1.5, b.y - 1.5, 1.6, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        // particles
        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;

        // player
        if (state !== 'over' && !(player.inv > 0 && Math.floor(time * 14) % 2 === 0)) {
          const flame = 8 + Math.sin(time * 40) * 4;
          const fg = ctx.createLinearGradient(0, player.y + 8, 0, player.y + 18 + flame);
          fg.addColorStop(0, '#fef08a');
          fg.addColorStop(1, 'rgba(34,211,238,0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.moveTo(player.x - 6, player.y + 8);
          ctx.lineTo(player.x, player.y + 18 + flame);
          ctx.lineTo(player.x + 6, player.y + 8);
          ctx.closePath();
          ctx.fill();

          ctx.save();
          ctx.translate(player.x, player.y);
          ctx.shadowColor = 'rgba(34,211,238,0.9)';
          ctx.shadowBlur = 20;
          const sg = ctx.createLinearGradient(0, -18, 0, 12);
          sg.addColorStop(0, '#a5f3fc');
          sg.addColorStop(0.55, '#22d3ee');
          sg.addColorStop(1, '#6366f1');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(0, -19);
          ctx.lineTo(8, 2);
          ctx.lineTo(18, 9);
          ctx.lineTo(6, 7);
          ctx.lineTo(3, 12);
          ctx.lineTo(-3, 12);
          ctx.lineTo(-6, 7);
          ctx.lineTo(-18, 9);
          ctx.lineTo(-8, 2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath(); ctx.arc(player.x, player.y - 8, 3, 0, Math.PI * 2); ctx.fill();
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(6,4,14,0.6)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#eef2ff';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('STAR BLASTER', W / 2, H / 2 - 40);
          ctx.fillStyle = '#a5b4fc';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('← → to move · Space to fire', W / 2, H / 2 + 2);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to defend Earth', W / 2, H / 2 + 40);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,3,12,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('INVADED', W / 2, H / 2 - 38);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText('Score  ' + score, W / 2, H / 2 + 2);
          ctx.fillStyle = '#a5b4fc';
          ctx.font = '700 15px "Segoe UI", sans-serif';
          ctx.fillText('Wave ' + wave + (newBest ? '  ·  ★ NEW BEST ★' : ''), W / 2, H / 2 + 32);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText(time - overAt > 0.4 ? 'Tap or press Space to try again' : '…', W / 2, H / 2 + 68);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     JELLY JUMP
     ============================================================ */
  A.register({
    id: 'jelly-jump',
    name: 'Jelly Jump',
    emoji: '🍮',
    cat: 'Action',
    blurb: 'Bounce upward forever. Falling is not an option.',
    glow: '#f472b6',
    fmtBest: v => v + ' m',
    mount(root, api) {
      const W = 420, H = 620;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const player = { x: W / 2 - 17, y: H - 240, w: 34, h: 34, vy: 0, vx: 0 };
      let platforms = [], score = 0, state = 'ready', time = 0, newBest = false, lastHud = -1;

      const stars = [];
      for (let i = 0; i < 45; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, s: A.rand(0.5, 1.8), tw: A.rand(0, 6) });

      function hud() {
        api.hud('Height <b class="hud-score">' + Math.floor(score) + ' m</b>');
      }

      function addPlatform(x, y, w, type) {
        platforms.push({ x, y, w, h: 14, type, vx: type === 'moving' ? A.rand(-52, 52) : 0, squash: 0, phase: A.rand(0, 6) });
      }

      function spawnAbove() {
        let top = Infinity;
        for (const p of platforms) top = Math.min(top, p.y);
        while (top > -70) {
          top -= A.rand(80, 116);
          const r = Math.random();
          const type = r < 0.14 ? 'moving' : r < 0.24 ? 'spring' : 'normal';
          addPlatform(A.rand(12, W - 92), top, A.rand(64, 84), type);
        }
      }

      function reset() {
        platforms = [];
        addPlatform(W / 2 - 62, H - 110, 124, 'normal');
        let y = H - 110;
        while (y > -70) {
          y -= A.rand(80, 116);
          const r = Math.random();
          const type = r < 0.14 ? 'moving' : r < 0.24 ? 'spring' : 'normal';
          addPlatform(A.rand(12, W - 92), y, A.rand(64, 84), type);
        }
        player.x = W / 2 - 17;
        player.y = H - 180;
        player.vy = 0;
        player.vx = 0;
        score = 0;
        state = 'ready';
        newBest = false;
        lastHud = -1;
        hud();
      }

      function start() {
        state = 'playing';
        player.vy = -780;
        api.sfx('jump');
      }

      function die() {
        state = 'over';
        api.sfx('lose');
        newBest = api.submit(Math.floor(score));
      }

      api.controls(keys, [
        { label: '◀', code: 'ArrowLeft', aria: 'Move left' },
        { label: '▶', code: 'ArrowRight', aria: 'Move right' }
      ]);
      api.pointer(view, { down: () => { if (state === 'ready') start(); else if (state === 'over') reset(); } });

      reset();

      api.loop(dt => {
        time += dt;

        if (state === 'ready' && (keys.hit('Space') || keys.hit('ArrowUp') || keys.hit('KeyW') || keys.hit('Enter'))) start();
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        if (state === 'playing') {
          let dx = 0;
          if (keys.down('ArrowLeft') || keys.down('KeyA')) dx -= 1;
          if (keys.down('ArrowRight') || keys.down('KeyD')) dx += 1;
          player.vx = A.lerp(player.vx, dx * 330, 12 * dt);

          player.vy += 1320 * dt;
          player.x += player.vx * dt;
          player.y += player.vy * dt;

          if (player.x > W) player.x = -player.w;
          if (player.x + player.w < 0) player.x = W;

          if (player.vy > 0) {
            const prevBottom = player.y + player.h - player.vy * dt;
            for (const p of platforms) {
              if (player.x + player.w > p.x + 5 && player.x < p.x + p.w - 5 &&
                  player.y + player.h >= p.y && prevBottom <= p.y + 10) {
                player.y = p.y - player.h;
                player.vy = p.type === 'spring' ? -1150 : -780;
                p.squash = 1;
                api.sfx(p.type === 'spring' ? 'jump' : 'hop');
                break;
              }
            }
          }

          if (player.y < H * 0.4 && player.vy < 0) {
            const d = H * 0.4 - player.y;
            player.y = H * 0.4;
            for (const p of platforms) p.y += d;
            score += d * 0.1;
            spawnAbove();
            platforms = platforms.filter(p => p.y < H + 60);
          }

          for (const p of platforms) {
            if (p.type === 'moving') {
              p.x += p.vx * dt;
              if (p.x < 6) { p.x = 6; p.vx *= -1; }
              if (p.x + p.w > W - 6) { p.x = W - 6 - p.w; p.vx *= -1; }
            }
            p.squash = Math.max(0, p.squash - dt * 5);
          }

          const h = Math.floor(score);
          if (h !== lastHud) { lastHud = h; hud(); }

          if (player.y > H + 30) die();
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#160b2a');
        bg.addColorStop(0.55, '#2a1140');
        bg.addColorStop(1, '#4a1a3f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (const s of stars) {
          ctx.globalAlpha = 0.3 + Math.sin(time * 2 + s.tw) * 0.3;
          ctx.fillStyle = '#f9a8d4';
          ctx.fillRect(s.x, s.y, s.s, s.s);
        }
        ctx.globalAlpha = 1;

        // floating background jellies
        for (let i = 0; i < 4; i++) {
          const bx = (i * 137 + 60) % W;
          const by = (i * 211 + time * 12) % (H + 120) - 60;
          ctx.fillStyle = 'rgba(244,114,182,0.06)';
          ctx.beginPath();
          ctx.ellipse(bx, by, 46, 30, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const p of platforms) {
          const squash = p.squash * 4;
          ctx.save();
          if (p.type === 'spring') {
            ctx.shadowColor = 'rgba(250,204,21,0.7)';
            ctx.shadowBlur = 12;
            ctx.fillStyle = '#facc15';
          } else if (p.type === 'moving') {
            ctx.shadowColor = 'rgba(34,211,238,0.6)';
            ctx.shadowBlur = 12;
            ctx.fillStyle = '#22d3ee';
          } else {
            ctx.shadowColor = 'rgba(74,222,128,0.6)';
            ctx.shadowBlur = 12;
            ctx.fillStyle = '#4ade80';
          }
          A.roundRect(ctx, p.x, p.y + squash, p.w, p.h - squash, 7);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          A.roundRect(ctx, p.x + 5, p.y + 3 + squash, p.w - 10, 3, 2);
          ctx.fill();
          if (p.type === 'spring') {
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 0; i < 3; i++) {
              ctx.moveTo(p.x + p.w / 2 - 7, p.y - 2 - i * 3);
              ctx.lineTo(p.x + p.w / 2 + 7, p.y - 3.5 - i * 3);
            }
            ctx.stroke();
          }
        }

        // player jelly
        const stretch = A.clamp(-player.vy / 900, -0.25, 0.35);
        ctx.save();
        ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
        ctx.scale(1 - stretch * 0.35, 1 + stretch * 0.35);
        ctx.shadowColor = 'rgba(244,114,182,0.8)';
        ctx.shadowBlur = 20;
        const jg = ctx.createLinearGradient(0, -18, 0, 18);
        jg.addColorStop(0, '#fda4af');
        jg.addColorStop(1, '#ec4899');
        ctx.fillStyle = jg;
        A.roundRect(ctx, -17, -17, 34, 34, 14);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(-6, -3, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(6, -3, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1f1230';
        const look = A.clamp(player.vx / 400, -1.4, 1.4);
        ctx.beginPath(); ctx.arc(-6 + look, -3, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(6 + look, -3, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1f1230';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 5, 4.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        ctx.restore();

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(8,4,16,0.6)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f9a8d4';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText('JELLY JUMP', W / 2, H / 2 - 34);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('← → to steer · bounce on everything', W / 2, H / 2 + 4);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to start climbing', W / 2, H / 2 + 42);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(8,4,16,0.68)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText('SPLAT', W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText(Math.floor(score) + ' m', W / 2, H / 2 + 8);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 36);
          }
          ctx.fillStyle = '#a8b0c5';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space to try again', W / 2, H / 2 + 70);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     NEON DASH
     ============================================================ */
  A.register({
    id: 'neon-dash',
    name: 'Neon Dash',
    emoji: '⚡',
    cat: 'Action',
    blurb: 'Sprint the skyline. Jump the junk. Double jump is a gift.',
    glow: '#22d3ee',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 640, H = 360, GROUND = 296;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const player = { x: 130, y: GROUND - 46, w: 28, h: 46, vy: 0, jumps: 0 };
      const GRAV = 2200, JUMP = -760;
      let obstacles = [], dust = [], speed = 270, dist = 0, state = 'ready', time = 0, newBest = false, lastHud = -1;

      const stars = [];
      for (let i = 0; i < 55; i++) stars.push({ x: Math.random() * W, y: Math.random() * (GROUND - 40), s: A.rand(0.5, 1.8), tw: A.rand(0, 6) });

      const farBuildings = [], nearBuildings = [];
      function makeBuildings(arr, count, minH, maxH) {
        let x = -40;
        for (let i = 0; i < count; i++) {
          const w = A.rand(34, 72);
          arr.push({ x, w, h: A.rand(minH, maxH) });
          x += w + A.rand(8, 26);
        }
      }
      makeBuildings(farBuildings, 22, 50, 140);
      makeBuildings(nearBuildings, 16, 30, 90);

      function hud() {
        const s = Math.floor(dist / 12);
        if (s === lastHud) return;
        lastHud = s;
        api.hud('Score <b class="hud-score">' + s + '</b> · Speed <b>' + Math.round(speed / 27) + 'x</b>');
      }

      function reset() {
        obstacles = [];
        dust = [];
        speed = 285;
        dist = 0;
        player.y = GROUND - player.h;
        player.vy = 0;
        player.jumps = 0;
        state = 'ready';
        newBest = false;
        lastHud = -1;
        hud();
      }

      function jump() {
        if (state === 'over') { reset(); return; }
        if (state === 'ready') state = 'playing';
        if (player.jumps < 2) {
          player.vy = player.jumps === 0 ? JUMP : JUMP * 0.86;
          player.jumps++;
          api.sfx('jump');
        }
      }

      function die() {
        state = 'over';
        api.sfx('lose');
        newBest = api.submit(Math.floor(dist / 12));
      }

      api.pointer(view, { down: jump });
      api.onKey(e => {
        if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) jump();
      });

      reset();

      api.loop(dt => {
        time += dt;

        if (state === 'ready' && (keys.hit('Space') || keys.hit('ArrowUp') || keys.hit('KeyW'))) jump();
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        if (state === 'playing') {
          speed = Math.min(580, speed + 8 * dt);
          dist += speed * dt;
          player.vy += GRAV * dt;
          player.y += player.vy * dt;

          if (player.y + player.h >= GROUND) {
            if (player.vy > 200) {
              for (let i = 0; i < 6; i++) dust.push({ x: player.x + A.rand(0, 24), y: GROUND - 2, vx: A.rand(-40, 120), vy: A.rand(-80, -10), life: 0.4, max: 0.4 });
            }
            player.y = GROUND - player.h;
            player.vy = 0;
            player.jumps = 0;
          }

          if (!obstacles.length || obstacles[obstacles.length - 1].x < W - (170 + speed * 0.35)) {
            const h = A.rand(26, 66);
            const w = A.rand(20, 42);
            obstacles.push({ x: W + 40, y: GROUND - h, w, h, hue: A.rand(280, 330) });
          }

          for (const o of obstacles) o.x -= speed * dt;
          obstacles = obstacles.filter(o => o.x + o.w > -20);

          for (const o of obstacles) {
            if (player.x + player.w - 6 > o.x && player.x + 6 < o.x + o.w &&
                player.y + player.h - 4 > o.y && player.y + 4 < o.y + o.h) {
              die();
              break;
            }
          }

          if (Math.random() < 0.5) dust.push({ x: player.x, y: player.y + player.h - 4, vx: -speed * 0.3, vy: A.rand(-30, 10), life: 0.3, max: 0.3 });
          hud();
        }

        for (const d of dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 200 * dt; d.life -= dt; }
        dust = dust.filter(d => d.life > 0);

        /* ---------- draw ---------- */
        const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
        sky.addColorStop(0, '#080a1a');
        sky.addColorStop(0.6, '#1a0f38');
        sky.addColorStop(1, '#33103f');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        for (const s of stars) {
          ctx.globalAlpha = 0.25 + Math.sin(time * 2 + s.tw) * 0.3;
          ctx.fillStyle = '#e0e7ff';
          ctx.fillRect(s.x, s.y, s.s, s.s);
        }
        ctx.globalAlpha = 1;

        // sun
        const sunX = W * 0.74, sunY = 158, sunR = 74;
        const sg = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
        sg.addColorStop(0, '#fbbf24');
        sg.addColorStop(0.5, '#fb7185');
        sg.addColorStop(1, '#a855f7');
        ctx.save();
        ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = sg;
        ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
        ctx.fillStyle = 'rgba(8,10,26,0.65)';
        for (let i = 0; i < 7; i++) {
          const yy = sunY + 8 + i * 11;
          ctx.fillRect(sunX - sunR, yy, sunR * 2, 3 + i * 0.9);
        }
        ctx.restore();

        // skyline far
        for (const b of farBuildings) {
          b.x -= speed * 0.18 * dt;
          if (b.x + b.w < -10) b.x = W + A.rand(0, 30);
          ctx.fillStyle = '#160d2b';
          ctx.fillRect(b.x, GROUND - b.h, b.w, b.h);
          ctx.fillStyle = 'rgba(167,139,250,0.18)';
          for (let wy = GROUND - b.h + 10; wy < GROUND - 8; wy += 16) {
            for (let wx = b.x + 7; wx < b.x + b.w - 6; wx += 14) {
              if (Math.random() < 0.25) ctx.fillRect(wx, wy, 4, 6);
            }
          }
        }

        // skyline near
        for (const b of nearBuildings) {
          b.x -= speed * 0.42 * dt;
          if (b.x + b.w < -10) b.x = W + A.rand(0, 40);
          ctx.fillStyle = '#0d0820';
          ctx.fillRect(b.x, GROUND - b.h, b.w, b.h);
          ctx.fillStyle = 'rgba(34,211,238,0.22)';
          for (let wy = GROUND - b.h + 8; wy < GROUND - 6; wy += 14) {
            for (let wx = b.x + 6; wx < b.x + b.w - 4; wx += 12) {
              if (Math.random() < 0.2) ctx.fillRect(wx, wy, 3, 5);
            }
          }
        }

        // ground
        const gg = ctx.createLinearGradient(0, GROUND, 0, H);
        gg.addColorStop(0, '#120b22');
        gg.addColorStop(1, '#07060f');
        ctx.fillStyle = gg;
        ctx.fillRect(0, GROUND, W, H - GROUND);
        ctx.save();
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 16;
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, GROUND + 1); ctx.lineTo(W, GROUND + 1); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = 'rgba(34,211,238,0.25)';
        const off = (dist % 60);
        for (let x = -off; x < W; x += 60) ctx.fillRect(x, GROUND + 12, 30, 2);
        ctx.fillStyle = 'rgba(168,85,247,0.2)';
        for (let x = -(dist * 1.6 % 80); x < W; x += 80) {
          ctx.fillRect(x, GROUND + 30, 2, 30);
        }

        // obstacles
        for (const o of obstacles) {
          ctx.save();
          ctx.shadowColor = 'hsl(' + o.hue + ' 90% 60%)';
          ctx.shadowBlur = 18;
          ctx.fillStyle = 'hsl(' + o.hue + ' 80% 55%)';
          A.roundRect(ctx, o.x, o.y, o.w, o.h, 6);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = 'rgba(5,5,15,0.45)';
          A.roundRect(ctx, o.x + 5, o.y + 6, o.w - 10, o.h - 12, 3);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.25)';
          ctx.lineWidth = 1;
          A.roundRect(ctx, o.x + 1.5, o.y + 1.5, o.w - 3, o.h - 3, 5);
          ctx.stroke();
        }

        // dust
        for (const d of dust) {
          ctx.globalAlpha = Math.max(0, d.life / d.max) * 0.7;
          ctx.fillStyle = '#67e8f9';
          ctx.fillRect(d.x, d.y, 3, 3);
        }
        ctx.globalAlpha = 1;

        // player
        if (state !== 'over') {
          const onGround = player.y + player.h >= GROUND - 0.5;
          const legSwing = onGround ? Math.sin(time * 24) * 7 : 0;
          const px = player.x, py = player.y;
          ctx.save();
          ctx.shadowColor = 'rgba(34,211,238,0.8)';
          ctx.shadowBlur = 18;
          const bodyG = ctx.createLinearGradient(px, py, px, py + player.h);
          bodyG.addColorStop(0, '#a5f3fc');
          bodyG.addColorStop(0.6, '#22d3ee');
          bodyG.addColorStop(1, '#6366f1');
          ctx.fillStyle = bodyG;
          A.roundRect(ctx, px + 2, py + 10, player.w - 4, player.h - 14, 8);
          ctx.fill();
          ctx.beginPath(); ctx.arc(px + player.w / 2, py + 10, 11, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          // visor
          ctx.fillStyle = '#071018';
          A.roundRect(ctx, px + 8, py + 6, 13, 7, 3);
          ctx.fill();
          ctx.fillStyle = '#f0abfc';
          ctx.fillRect(px + 10, py + 8, 4, 2);
          // legs
          ctx.strokeStyle = '#a5f3fc';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(px + 10, py + player.h - 8); ctx.lineTo(px + 8 + legSwing, py + player.h); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(px + 18, py + player.h - 8); ctx.lineTo(px + 20 - legSwing, py + player.h); ctx.stroke();
          ctx.lineCap = 'butt';
          // speed trail
          if (speed > 330) {
            ctx.strokeStyle = 'rgba(34,211,238,0.25)';
            ctx.lineWidth = 2;
            for (let i = 0; i < 3; i++) {
              ctx.beginPath();
              ctx.moveTo(px - 12 - i * 10, py + 16 + i * 8);
              ctx.lineTo(px - 34 - i * 14, py + 16 + i * 8);
              ctx.stroke();
            }
          }
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,5,15,0.55)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#e0f2fe';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('NEON DASH', W / 2, H / 2 - 26);
          ctx.fillStyle = '#a5f3fc';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Space / ↑ / tap to jump · jump again mid-air', W / 2, H / 2 + 10);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to run', W / 2, H / 2 + 46);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,5,15,0.68)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('WIPEOUT', W / 2, H / 2 - 26);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText(Math.floor(dist / 12) + ' pts', W / 2, H / 2 + 10);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 38);
          }
          ctx.fillStyle = '#a8b0c5';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space to retry', W / 2, H / 2 + 72);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     HOP! (frogger)
     ============================================================ */
  A.register({
    id: 'hop',
    name: 'Hop!',
    emoji: '🐸',
    cat: 'Action',
    blurb: 'Dodge traffic, ride logs, reach the top.',
    glow: '#4ade80',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 480, H = 560, CELL = 40, COLS = 12;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const player = { x: W / 2, row: 13, bob: 0 };
      const roadLanes = [
        { row: 12, dir: -1, speed: 95, cars: [], color: '#f87171' },
        { row: 11, dir: 1, speed: 140, cars: [], color: '#fbbf24' },
        { row: 10, dir: -1, speed: 72, cars: [], color: '#a78bfa' },
        { row: 9, dir: 1, speed: 118, cars: [], color: '#fb923c' }
      ];
      const riverLanes = [
        { row: 7, dir: 1, speed: 58, logs: [] },
        { row: 6, dir: -1, speed: 84, logs: [] },
        { row: 5, dir: 1, speed: 68, logs: [] },
        { row: 4, dir: -1, speed: 46, logs: [] }
      ];
      let lives = 3, score = 0, goals = 0, state = 'ready', time = 0, newBest = false;
      let hopCd = 0, flash = 0, swipe = null, lastHud = '';

      function hud() {
        const s = 'Score <b class="hud-score">' + score + '</b> · Goals <b>' + goals + '</b> · Lives <b class="hud-lives">' + '♥'.repeat(Math.max(0, lives)) + '</b>';
        if (s !== lastHud) { lastHud = s; api.hud(s); }
      }

      function initLanes() {
        roadLanes.forEach((lane, li) => {
          lane.cars = [];
          const w = 52 + (li % 2) * 10;
          const gap = 158 + li * 26;
          for (let x = -80 + li * 40; x < W + 140; x += gap) {
            lane.cars.push({ x, w });
          }
        });
        riverLanes.forEach((lane, li) => {
          lane.logs = [];
          const w = CELL * (2 + (li % 2));
          const gap = 224 + li * 18;
          for (let x = -90 + li * 55; x < W + 160; x += gap) {
            lane.logs.push({ x, w });
          }
        });
      }

      function placePlayer() {
        player.x = W / 2;
        player.row = 13;
      }

      function startRun() {
        score = 0;
        lives = 3;
        goals = 0;
        placePlayer();
        state = 'ready';
        newBest = false;
        lastHud = '';
        hud();
      }

      function loseLife() {
        if (state !== 'playing') return;
        lives--;
        flash = 0.5;
        api.sfx('hit');
        if (lives <= 0) {
          state = 'over';
          api.sfx('lose');
          newBest = api.submit(score);
        } else {
          placePlayer();
        }
        hud();
      }

      function reachGoal() {
        score += 100;
        goals++;
        api.sfx('win');
        placePlayer();
        hud();
      }

      function hop(dx, dy) {
        if (state === 'ready') state = 'playing';
        if (state !== 'playing' || hopCd > 0) return;
        hopCd = 0.12;
        if (dy) player.row = A.clamp(player.row + dy, 0, 13);
        if (dx) player.x = A.clamp(player.x + dx * CELL, 16, W - 16);
        player.bob = 1;
        api.sfx('hop');
        if (player.row === 0) reachGoal();
      }

      function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
        return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
      }

      api.pointer(view, {
        down: p => {
          if (state === 'over') { startRun(); return; }
          swipe = p;
          if (state === 'ready') state = 'playing';
        },
        up: p => {
          if (!swipe) return;
          const dx = p.x - swipe.x, dy = p.y - swipe.y;
          swipe = null;
          if (Math.hypot(dx, dy) < 20) { hop(0, -1); return; }
          if (Math.abs(dx) > Math.abs(dy)) hop(Math.sign(dx), 0);
          else hop(0, Math.sign(dy));
        }
      });

      api.controls(keys, [
        { label: '▲', code: 'ArrowUp', aria: 'Hop up' },
        { label: '◀', code: 'ArrowLeft', aria: 'Hop left' },
        { label: '▼', code: 'ArrowDown', aria: 'Hop down' },
        { label: '▶', code: 'ArrowRight', aria: 'Hop right' }
      ]);

      initLanes();
      startRun();

      api.loop(dt => {
        time += dt;
        hopCd = Math.max(0, hopCd - dt);
        flash = Math.max(0, flash - dt * 2);
        player.bob = Math.max(0, player.bob - dt * 5);

        const scale = 1 + goals * 0.07;
        for (const lane of roadLanes) {
          for (const c of lane.cars) {
            c.x += lane.dir * lane.speed * scale * dt;
            if (lane.dir > 0 && c.x > W + 80) c.x -= W + 240;
            if (lane.dir < 0 && c.x + c.w < -80) c.x += W + 240;
          }
        }
        for (const lane of riverLanes) {
          for (const l of lane.logs) {
            l.x += lane.dir * lane.speed * scale * dt;
            if (lane.dir > 0 && l.x > W + 80) l.x -= W + 260;
            if (lane.dir < 0 && l.x + l.w < -80) l.x += W + 260;
          }
        }

        if (state === 'playing') {
          // key input
          if (keys.hit('ArrowUp') || keys.hit('KeyW')) hop(0, -1);
          else if (keys.hit('ArrowDown') || keys.hit('KeyS')) hop(0, 1);
          else if (keys.hit('ArrowLeft') || keys.hit('KeyA')) hop(-1, 0);
          else if (keys.hit('ArrowRight') || keys.hit('KeyD')) hop(1, 0);

          // ride logs / drown
          if (player.row >= 4 && player.row <= 7) {
            const lane = riverLanes.find(l => l.row === player.row);
            const log = lane.logs.find(l => player.x > l.x - 4 && player.x < l.x + l.w + 4);
            if (log) {
              player.x += lane.dir * lane.speed * scale * dt;
              if (player.x < -10 || player.x > W + 10) loseLife();
            } else {
              loseLife();
            }
          }

          // cars
          if (state === 'playing') {
            const py = player.row * CELL + CELL / 2;
            for (const lane of roadLanes) {
              if (lane.row !== player.row) continue;
              for (const c of lane.cars) {
                if (aabb(player.x - 11, py - 11, 22, 22, c.x + 4, py - 13, c.w - 8, 26)) {
                  loseLife();
                  break;
                }
              }
              if (state !== 'playing') break;
            }
          }
        }

        if (state === 'ready' && (keys.hit('Space') || keys.hit('Enter'))) state = 'playing';
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) startRun();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#081018');
        bg.addColorStop(1, '#0a0d14');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let row = 0; row < 14; row++) {
          const y = row * CELL;
          if (row === 0) {
            ctx.fillStyle = '#3b2a12';
            ctx.fillRect(0, y, W, CELL);
            ctx.fillStyle = 'rgba(251,191,36,0.8)';
            for (let x = 10; x < W; x += 44) {
              ctx.beginPath(); ctx.arc(x, y + CELL / 2, 5, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = 'rgba(251,191,36,0.18)';
            ctx.fillRect(0, y, W, 4);
          } else if ((row >= 1 && row <= 3) || row === 8 || row === 13) {
            ctx.fillStyle = row === 8 ? '#12261a' : '#0f1f16';
            ctx.fillRect(0, y, W, CELL);
            ctx.fillStyle = 'rgba(74,222,128,0.07)';
            for (let x = (row % 2) * 20; x < W; x += 40) ctx.fillRect(x, y + 8, 2, 24);
          } else if (row >= 4 && row <= 7) {
            ctx.fillStyle = row % 2 ? '#0a2640' : '#0c2c4a';
            ctx.fillRect(0, y, W, CELL);
            ctx.strokeStyle = 'rgba(56,189,248,0.16)';
            ctx.lineWidth = 1.5;
            for (let k = 0; k < 2; k++) {
              ctx.beginPath();
              for (let x = 0; x <= W; x += 8) {
                const yy = y + 12 + k * 18 + Math.sin((x + time * 40 + row * 20) / 26) * 2.4;
                if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
              }
              ctx.stroke();
            }
          } else {
            ctx.fillStyle = '#14141c';
            ctx.fillRect(0, y, W, CELL);
            ctx.fillStyle = 'rgba(255,255,255,0.10)';
            for (let x = 0; x < W; x += 32) ctx.fillRect(x + 8, y + CELL / 2 - 1, 16, 2);
          }
        }

        // logs
        for (const lane of riverLanes) {
          const y = lane.row * CELL;
          for (const l of lane.logs) {
            ctx.save();
            ctx.shadowColor = 'rgba(180,120,60,0.35)';
            ctx.shadowBlur = 8;
            const lg = ctx.createLinearGradient(l.x, y + 6, l.x, y + CELL - 6);
            lg.addColorStop(0, '#a16207');
            lg.addColorStop(1, '#713f12');
            ctx.fillStyle = lg;
            A.roundRect(ctx, l.x, y + 7, l.w, CELL - 14, 10);
            ctx.fill();
            ctx.restore();
            ctx.strokeStyle = 'rgba(253,224,71,0.25)';
            ctx.lineWidth = 1.5;
            for (let k = 1; k < 4; k++) {
              ctx.beginPath();
              ctx.ellipse(l.x + (l.w / 4) * k, y + CELL / 2, 4, 8, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }

        // cars
        for (const lane of roadLanes) {
          const y = lane.row * CELL;
          for (const c of lane.cars) {
            ctx.save();
            ctx.shadowColor = lane.color;
            ctx.shadowBlur = 10;
            ctx.fillStyle = lane.color;
            A.roundRect(ctx, c.x, y + 8, c.w, CELL - 16, 8);
            ctx.fill();
            ctx.restore();
            ctx.fillStyle = 'rgba(5,8,15,0.55)';
            A.roundRect(ctx, c.x + c.w * 0.28, y + 13, c.w * 0.32, CELL - 26, 3);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.fillRect(c.x + 4, y + 12, 4, 4);
            ctx.fillRect(c.x + c.w - 8, y + 12, 4, 4);
          }
        }

        // player frog
        const fy = player.row * CELL + CELL / 2;
        const hopLift = player.bob * 4;
        ctx.save();
        ctx.translate(player.x, fy - hopLift);
        ctx.shadowColor = 'rgba(74,222,128,0.8)';
        ctx.shadowBlur = 14;
        const fg = ctx.createLinearGradient(0, -12, 0, 12);
        fg.addColorStop(0, '#86efac');
        fg.addColorStop(1, '#22c55e');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.ellipse(0, 2, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-7, -7, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(7, -7, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#052e16';
        ctx.beginPath(); ctx.arc(-7, -8, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(7, -8, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath(); ctx.arc(-8, -9, 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(6, -9, 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#166534';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 2, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        // legs
        ctx.fillStyle = '#16a34a';
        ctx.beginPath(); ctx.ellipse(-11, 8, 4, 3, 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(11, 8, 4, 3, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        if (flash > 0) {
          ctx.fillStyle = 'rgba(248,113,113,' + flash * 0.35 + ')';
          ctx.fillRect(0, 0, W, H);
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,8,15,0.66)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#86efac';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('HOP!', W / 2, H / 2 - 52);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Cross the road, ride the logs, reach the gold.', W / 2, H / 2 - 18);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('Arrows / WASD · swipe on mobile', W / 2, H / 2 + 12);
          ctx.fillStyle = '#4ade80';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Press an arrow to start', W / 2, H / 2 + 48);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,8,15,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('ROADKILL', W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText('Score  ' + score, W / 2, H / 2 + 8);
          ctx.fillStyle = '#4ade80';
          ctx.font = '700 15px "Segoe UI", sans-serif';
          ctx.fillText(goals + ' goal' + (goals === 1 ? '' : 's') + (newBest ? '  ·  ★ NEW BEST ★' : ''), W / 2, H / 2 + 38);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space to retry', W / 2, H / 2 + 74);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });
})();
