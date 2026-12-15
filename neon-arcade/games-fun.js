/* NEON ARCADE — party & quick games */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     STACKER
     ============================================================ */
  A.register({
    id: 'stacker',
    name: 'Stacker',
    emoji: '🏗️',
    cat: 'Party',
    blurb: 'Stack it clean. One sloppy drop is the end.',
    glow: '#f472b6',
    fmtBest: v => v + ' blocks',
    mount(root, api) {
      const W = 400, H = 600, BH = 26;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let stack, moving, score, state, vx, perfectFlash, shake, newBest;

      function reset() {
        stack = [{ x: 90, y: H - 70, w: 220, color: '#8b5cf6' }];
        score = 0;
        state = 'ready';
        vx = 195;
        perfectFlash = 0;
        shake = 0;
        newBest = false;
        const base = stack[0];
        moving = { x: A.rand(0, W - base.w), y: base.y - BH, w: base.w };
        hud();
      }

      function hud() {
        api.hud('Score <b class="hud-score">' + score + '</b> blocks · Speed <b>' + Math.round(Math.abs(vx) / 50) + 'x</b>');
      }

      function drop() {
        if (state === 'over') { reset(); return; }
        if (state === 'ready') state = 'playing';
        const below = stack[stack.length - 1];
        const left = Math.max(moving.x, below.x);
        const right = Math.min(moving.x + moving.w, below.x + below.w);
        const overlap = right - left;
        if (overlap <= 0) {
          state = 'over';
          shake = 0.5;
          api.sfx('lose');
          newBest = api.submit(score);
          return;
        }
        const perfect = Math.abs(moving.x - below.x) < 4;
        const w = perfect ? below.w : overlap;
        const x = perfect ? below.x : left;
        stack.push({ x, y: moving.y, w, color: 'hsl(' + (262 + stack.length * 7) + ' 82% ' + (58 + (stack.length % 3) * 5) + '%)' });
        score++;
        perfectFlash = perfect ? 0.35 : 0;
        api.sfx(perfect ? 'coin' : 'drop');
        if (perfect) shake = 0.12;

        const top = stack[stack.length - 1];
        if (top.y < 150) {
          for (const b of stack) b.y += BH;
        }
        vx = (Math.random() < 0.5 ? -1 : 1) * (195 + score * 9);
        moving = { x: A.rand(0, W - top.w), y: top.y - BH, w: top.w };
        hud();
      }

      api.pointer(view, { down: () => drop() });

      reset();

      api.loop(dt => {
        if (state !== 'over') {
          moving.x += vx * dt;
          if (moving.x < 0) { moving.x = 0; vx *= -1; }
          if (moving.x + moving.w > W) { moving.x = W - moving.w; vx *= -1; }
        }
        if (keys.hit('Space') || keys.hit('Enter')) drop();
        perfectFlash = Math.max(0, perfectFlash - dt);
        shake = Math.max(0, shake - dt);

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#160b26');
        bg.addColorStop(1, '#08060f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // skyline glow
        const gl = ctx.createRadialGradient(W / 2, H - 120, 20, W / 2, H - 120, 340);
        gl.addColorStop(0, 'rgba(139,92,246,0.20)');
        gl.addColorStop(1, 'rgba(139,92,246,0)');
        ctx.fillStyle = gl;
        ctx.fillRect(0, 0, W, H);

        // guide lines
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 1;
        for (let y = 60; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        for (let x = 40; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }

        ctx.save();
        if (shake > 0) ctx.translate(A.rand(-3, 3) * shake * 2, A.rand(-3, 3) * shake * 2);

        for (let i = 0; i < stack.length; i++) {
          const b = stack[i];
          const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + BH);
          g.addColorStop(0, b.color);
          g.addColorStop(1, 'rgba(0,0,0,0.35)');
          ctx.fillStyle = g;
          A.roundRect(ctx, b.x, b.y, b.w, BH - 2, 4);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.fillRect(b.x + 4, b.y + 3, b.w - 8, 2);
        }

        if (state !== 'over') {
          ctx.save();
          ctx.shadowColor = 'rgba(244,114,182,0.9)';
          ctx.shadowBlur = 20;
          const mg = ctx.createLinearGradient(moving.x, moving.y, moving.x, moving.y + BH);
          mg.addColorStop(0, '#f9a8d4');
          mg.addColorStop(1, '#db2777');
          ctx.fillStyle = mg;
          A.roundRect(ctx, moving.x, moving.y, moving.w, BH - 2, 4);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(moving.x + 4, moving.y + 3, moving.w - 8, 2);
        }

        if (perfectFlash > 0) {
          ctx.globalAlpha = perfectFlash / 0.35;
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 3;
          const top = stack[stack.length - 1];
          A.roundRect(ctx, top.x - 4, top.y - 4, top.w + 8, BH + 4, 8);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.restore();

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(6,4,12,0.55)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f9a8d4';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('STACKER', W / 2, H / 2 - 36);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Drop the block. Keep the overlap.', W / 2, H / 2 + 2);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space to stack', W / 2, H / 2 + 38);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(6,4,12,0.68)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText('TOPPLED', W / 2, H / 2 - 40);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 26px "Segoe UI", sans-serif';
          ctx.fillText(score + ' blocks', W / 2, H / 2 + 2);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 32);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space to rebuild', W / 2, H / 2 + 68);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     BEAT TILES
     ============================================================ */
  A.register({
    id: 'beat-tiles',
    name: 'Beat Tiles',
    emoji: '🎵',
    cat: 'Party',
    blurb: 'Hit the notes. Keep the combo alive.',
    glow: '#fbbf24',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 400, H = 600, LW = W / 4, TILE_H = 112, HIT_Y = H - 136;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const CODES = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
      const COLORS = ['#f472b6', '#22d3ee', '#fbbf24', '#4ade80'];

      let tiles, lives, score, combo, maxCombo, speed, spawnT, state, time;
      let laneFlash, pops, newBest;

      function reset() {
        tiles = [];
        lives = 3;
        score = 0;
        combo = 0;
        maxCombo = 0;
        speed = 245;
        spawnT = 0.4;
        state = 'ready';
        time = 0;
        laneFlash = [0, 0, 0, 0];
        pops = [];
        newBest = false;
        hud();
      }

      function hud() {
        api.hud('Score <b class="hud-score">' + score + '</b> · Combo <b>x' + combo + '</b> · <b class="hud-lives">' + '♥'.repeat(Math.max(0, lives)) + '</b>');
      }

      function spawn() {
        const lane = A.randInt(0, 3);
        if (tiles.some(t => t.lane === lane && t.y < 210)) return;
        tiles.push({ lane, y: -TILE_H });
      }

      function press(lane) {
        if (state === 'ready') { state = 'playing'; }
        else if (state === 'over') { reset(); return; }
        laneFlash[lane] = 1;
        if (state !== 'playing') return;
        const center = t => t.y + TILE_H / 2;
        const cand = tiles
          .filter(t => t.lane === lane && Math.abs(center(t) - HIT_Y) < 88)
          .sort((a, b) => Math.abs(center(a) - HIT_Y) - Math.abs(center(b) - HIT_Y));
        const t = cand[0];
        if (t) {
          tiles.splice(tiles.indexOf(t), 1);
          combo++;
          maxCombo = Math.max(maxCombo, combo);
          score += 10 + Math.min(combo, 10) * 2;
          pops.push({ x: lane * LW + LW / 2, y: HIT_Y, text: '+' + (10 + Math.min(combo, 10) * 2), life: 0.6 });
          api.tone(300 + lane * 80, 0.1, 'triangle', 0.05, 380 + lane * 80);
          hud();
        } else {
          combo = 0;
          api.sfx('move');
          hud();
        }
      }

      api.controls(keys, [
        { label: 'D', code: 'KeyD', aria: 'Lane 1' },
        { label: 'F', code: 'KeyF', aria: 'Lane 2' },
        { label: 'J', code: 'KeyJ', aria: 'Lane 3' },
        { label: 'K', code: 'KeyK', aria: 'Lane 4' }
      ]);
      api.pointer(view, { down: p => press(A.clamp(Math.floor(p.x / LW), 0, 3)) });

      reset();

      api.loop(dt => {
        time += dt;
        for (let i = 0; i < 4; i++) laneFlash[i] = Math.max(0, laneFlash[i] - dt * 4);

        for (let i = 0; i < 4; i++) if (keys.hit(CODES[i])) press(i);

        if (state === 'playing') {
          speed = Math.min(580, 245 + score * 2.4);
          spawnT -= dt;
          if (spawnT <= 0) {
            spawn();
            spawnT = Math.max(0.34, 0.66 - score * 0.003);
          }
          for (const t of tiles) t.y += speed * dt;
          for (let i = tiles.length - 1; i >= 0; i--) {
            if (tiles[i].y > H) {
              tiles.splice(i, 1);
              lives--;
              combo = 0;
              api.sfx('buzzer');
              hud();
              if (lives <= 0) {
                state = 'over';
                api.sfx('lose');
                newBest = api.submit(score);
              }
            }
          }
        }

        for (const p of pops) { p.y -= 40 * dt; p.life -= dt; }
        pops = pops.filter(p => p.life > 0);

        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0c0818');
        bg.addColorStop(1, '#06040c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let i = 0; i < 4; i++) {
          const x = i * LW;
          ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.018)' : 'rgba(255,255,255,0.035)';
          ctx.fillRect(x, 0, LW, H);
          ctx.fillStyle = laneFlash[i] > 0 ? 'rgba(255,255,255,' + laneFlash[i] * 0.10 + ')' : 'transparent';
          ctx.fillRect(x, 0, LW, H);
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke();
          // lane key hint
          ctx.fillStyle = 'rgba(255,255,255,0.10)';
          ctx.font = '800 18px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(['D', 'F', 'J', 'K'][i], x + LW / 2, H - 30);
        }

        // hit zone
        const hz = ctx.createLinearGradient(0, HIT_Y - 70, 0, HIT_Y + 70);
        hz.addColorStop(0, 'rgba(255,255,255,0)');
        hz.addColorStop(0.5, 'rgba(255,255,255,0.07)');
        hz.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = hz;
        ctx.fillRect(0, HIT_Y - 70, W, 140);
        ctx.save();
        ctx.shadowColor = 'rgba(34,211,238,0.8)';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = 'rgba(34,211,238,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, HIT_Y); ctx.lineTo(W, HIT_Y); ctx.stroke();
        ctx.restore();

        for (const t of tiles) {
          const x = t.lane * LW + 7;
          const w = LW - 14;
          ctx.save();
          ctx.shadowColor = COLORS[t.lane];
          ctx.shadowBlur = 16;
          const g = ctx.createLinearGradient(x, t.y, x, t.y + TILE_H);
          g.addColorStop(0, COLORS[t.lane]);
          g.addColorStop(1, 'rgba(0,0,0,0.45)');
          ctx.fillStyle = g;
          A.roundRect(ctx, x, t.y, w, TILE_H - 8, 10);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          A.roundRect(ctx, x + 5, t.y + 5, w - 10, 3, 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(5,5,12,0.55)';
          ctx.font = '900 30px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('♪', x + w / 2, t.y + TILE_H / 2 + 2);
        }

        for (const p of pops) {
          ctx.globalAlpha = Math.max(0, p.life / 0.6);
          ctx.fillStyle = '#fef08a';
          ctx.font = '800 15px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.text, p.x, p.y);
        }
        ctx.globalAlpha = 1;
        ctx.textAlign = 'left';

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,3,10,0.62)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText('BEAT TILES', W / 2, H / 2 - 46);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap D F J K (or the lanes) when a tile', W / 2, H / 2 - 10);
          ctx.fillText('crosses the glowing line.', W / 2, H / 2 + 12);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Press any lane key to start', W / 2, H / 2 + 50);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,3,10,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText('OFF BEAT', W / 2, H / 2 - 36);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText('Score  ' + score, W / 2, H / 2 + 4);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '700 15px "Segoe UI", sans-serif';
          ctx.fillText('Best combo x' + maxCombo + (newBest ? '  ·  ★ NEW BEST ★' : ''), W / 2, H / 2 + 34);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space to retry', W / 2, H / 2 + 70);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     WHACK-A-MOLE
     ============================================================ */
  A.register({
    id: 'whack-a-mole',
    name: 'Whack-a-Mole',
    emoji: '🔨',
    cat: 'Party',
    blurb: 'Thirty seconds. Nine holes. One hammer.',
    glow: '#f97316',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 480, H = 480;
      const view = api.canvas(W, H);
      const ctx = view.ctx;

      let holes, score, timeLeft, state, spawnT, time, particles, newBest, lastPointer, lastHud;

      function reset() {
        holes = [];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            holes.push({ x: 96 + c * 144, y: 128 + r * 128, state: 'empty', t: 0, rise: 0, golden: false });
          }
        }
        score = 0;
        timeLeft = 30;
        state = 'ready';
        spawnT = 0.5;
        time = 0;
        particles = [];
        newBest = false;
        lastPointer = null;
        lastHud = '';
        hud();
      }

      function hud() {
        const s = 'Score <b class="hud-score">' + score + '</b> · Time <b>' + Math.ceil(Math.max(0, timeLeft)) + 's</b>';
        if (s !== lastHud) { lastHud = s; api.hud(s); }
      }

      function burst(x, y, golden) {
        for (let i = 0; i < (golden ? 16 : 8); i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = A.rand(30, 150);
          particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: A.rand(0.3, 0.7), max: 0.7, color: golden ? '#fbbf24' : '#a16207', size: A.rand(2, 5) });
        }
      }

      function whack(p) {
        if (state === 'ready') { state = 'playing'; return; }
        if (state === 'over') { reset(); return; }
        let best = null, bestD = 62;
        for (const h of holes) {
          const d = Math.hypot(p.x - h.x, p.y - (h.y - h.rise * 12));
          if (d < bestD) { bestD = d; best = h; }
        }
        if (best && best.state === 'up' && best.rise > 0.4) {
          best.state = 'hit';
          best.t = 0.22;
          score += best.golden ? 5 : 1;
          burst(best.x, best.y - 16, best.golden);
          api.sfx(best.golden ? 'coin' : 'pop');
          hud();
        } else {
          api.sfx('move');
        }
      }

      api.pointer(view, {
        down: p => whack(p),
        move: p => { lastPointer = p; }
      });

      reset();

      api.loop(dt => {
        time += dt;
        if (state === 'playing') {
          timeLeft -= dt;
          if (timeLeft <= 0) {
            timeLeft = 0;
            state = 'over';
            api.sfx('win');
            newBest = api.submit(score);
            hud();
          }
          spawnT -= dt;
          if (spawnT <= 0) {
            const elapsed = 30 - timeLeft;
            spawnT = Math.max(0.26, 0.74 - elapsed * 0.018);
            const empty = holes.filter(h => h.state === 'empty');
            if (empty.length) {
              const h = A.pick(empty);
              h.state = 'up';
              h.t = Math.max(0.5, 0.95 - elapsed * 0.018);
              h.golden = Math.random() < 0.13;
              h.rise = 0;
            }
          }
          hud();
        }

        for (const h of holes) {
          if (h.state === 'up') {
            h.rise = Math.min(1, h.rise + dt * 7);
            h.t -= dt;
            if (h.t <= 0) { h.state = 'empty'; }
          } else if (h.state === 'hit') {
            h.t -= dt;
            h.rise = Math.max(0, h.rise - dt * 9);
            if (h.t <= 0) h.state = 'empty';
          } else {
            h.rise = Math.max(0, h.rise - dt * 7);
          }
        }

        for (const p of particles) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy += 500 * dt;
          p.life -= dt;
        }
        particles = particles.filter(p => p.life > 0);

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#132b1f');
        bg.addColorStop(1, '#07130d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // grass texture
        ctx.strokeStyle = 'rgba(74,222,128,0.08)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 26; i++) {
          const x = (i * 53 + 20) % W;
          const y = (i * 37 + 30) % H;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 3, y - 10); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x + 6, y); ctx.lineTo(x + 4, y - 8); ctx.stroke();
        }

        if (state === 'playing') {
          // timer bar
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          A.roundRect(ctx, 60, 26, W - 120, 10, 5); ctx.fill();
          const tg = ctx.createLinearGradient(60, 0, W - 60, 0);
          tg.addColorStop(0, '#4ade80');
          tg.addColorStop(1, '#fbbf24');
          ctx.fillStyle = tg;
          A.roundRect(ctx, 60, 26, (W - 120) * (timeLeft / 30), 10, 5); ctx.fill();
        }

        for (const h of holes) {
          // hole
          ctx.fillStyle = '#04110a';
          ctx.beginPath(); ctx.ellipse(h.x, h.y, 50, 20, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(74,222,128,0.22)';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(h.x, h.y, 52, 22, 0, 0, Math.PI * 2); ctx.stroke();

          if (h.rise > 0.01) {
            const rise = h.rise;
            const cy = h.y - rise * 34;
            ctx.save();
            ctx.beginPath();
            ctx.rect(h.x - 60, h.y - 80, 120, 80);
            ctx.clip();
            ctx.shadowColor = h.golden ? 'rgba(251,191,36,0.8)' : 'rgba(0,0,0,0.5)';
            ctx.shadowBlur = h.golden ? 18 : 8;
            const mg = ctx.createLinearGradient(h.x, cy - 26, h.x, cy + 26);
            if (h.golden) { mg.addColorStop(0, '#fde68a'); mg.addColorStop(1, '#d97706'); }
            else { mg.addColorStop(0, '#c08552'); mg.addColorStop(1, '#7c4a1e'); }
            ctx.fillStyle = mg;
            ctx.beginPath(); ctx.ellipse(h.x, cy, 27, 32, 0, 0, Math.PI * 2); ctx.fill();
            // ears
            ctx.beginPath(); ctx.arc(h.x - 18, cy - 24, 8, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(h.x + 18, cy - 24, 8, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            // face
            ctx.fillStyle = '#1c1208';
            ctx.beginPath(); ctx.arc(h.x - 9, cy - 5, 3.2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(h.x + 9, cy - 5, 3.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.beginPath(); ctx.arc(h.x - 10, cy - 6, 1.2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(h.x + 8, cy - 6, 1.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = h.golden ? '#b45309' : '#3f2410';
            ctx.beginPath(); ctx.ellipse(h.x, cy + 5, 5, 4, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#1c1208';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(h.x, cy + 2, 11, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
            // teeth
            ctx.fillStyle = '#fff7ed';
            ctx.fillRect(h.x - 6, cy + 9, 4, 5);
            ctx.fillRect(h.x + 2, cy + 9, 4, 5);
            if (h.golden) {
              ctx.fillStyle = 'rgba(255,255,255,0.8)';
              ctx.font = '800 12px "Segoe UI", sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('★', h.x, cy - 38);
            }
            ctx.restore();
            // front rim
            ctx.fillStyle = 'rgba(4,17,10,0.9)';
            ctx.beginPath(); ctx.ellipse(h.x, h.y + 4, 50, 17, 0, 0, Math.PI); ctx.fill();
            ctx.strokeStyle = 'rgba(74,222,128,0.3)';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(h.x, h.y + 1, 51, 19, 0, 0, Math.PI); ctx.stroke();
          }
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(4,10,6,0.62)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb923c';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('WHACK-A-MOLE', W / 2, H / 2 - 40);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Tap the moles. 30 seconds. Go.', W / 2, H / 2 + 2);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to start swinging', W / 2, H / 2 + 40);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,10,6,0.7)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('TIME!', W / 2, H / 2 - 40);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 44px "Segoe UI", sans-serif';
          ctx.fillText(score + ' pts', W / 2, H / 2 + 14);
          if (newBest) {
            ctx.fillStyle = '#34d399';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 46);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to play again', W / 2, H / 2 + 82);
          ctx.textAlign = 'left';
        }

        // hammer at pointer
        if (lastPointer && state === 'playing') {
          ctx.save();
          ctx.translate(lastPointer.x, lastPointer.y);
          ctx.rotate(-0.5);
          ctx.fillStyle = '#92400e';
          A.roundRect(ctx, -3, -4, 6, 34, 3); ctx.fill();
          ctx.fillStyle = '#f97316';
          A.roundRect(ctx, -14, -22, 28, 20, 6); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.3)';
          A.roundRect(ctx, -11, -19, 22, 5, 3); ctx.fill();
          ctx.restore();
        }
      });
    }
  });

  /* ============================================================
     TARGET RUSH
     ============================================================ */
  A.register({
    id: 'target-rush',
    name: 'Target Rush',
    emoji: '🎯',
    cat: 'Party',
    blurb: 'Thirty seconds of click-sniper glory.',
    glow: '#22d3ee',
    fmtBest: v => v + ' hits',
    mount(root, api) {
      const W = 600, H = 400;
      const view = api.canvas(W, H);
      const ctx = view.ctx;

      let target, score, shots, timeLeft, state, time, particles, newBest, crosshair, lastHud;

      function newTarget() {
        const margin = 52;
        target = {
          x: A.rand(margin, W - margin),
          y: A.rand(margin, H - margin),
          r: Math.max(13, 27 - score * 0.28),
          vx: 0, vy: 0
        };
        if (score >= 6) {
          const a = A.rand(0, Math.PI * 2);
          const sp = 40 + Math.min(100, score * 2.4);
          target.vx = Math.cos(a) * sp;
          target.vy = Math.sin(a) * sp;
        }
      }

      function reset() {
        score = 0;
        shots = 0;
        timeLeft = 30;
        state = 'ready';
        time = 0;
        particles = [];
        newBest = false;
        crosshair = { x: W / 2, y: H / 2 };
        lastHud = '';
        newTarget();
        hud();
      }

      function hud() {
        const acc = shots ? Math.round(score / shots * 100) : 100;
        const s = 'Hits <b class="hud-score">' + score + '</b> · Accuracy <b>' + acc + '%</b> · Time <b>' + Math.ceil(Math.max(0, timeLeft)) + 's</b>';
        if (s !== lastHud) { lastHud = s; api.hud(s); }
      }

      function shoot(p) {
        crosshair = p;
        if (state === 'ready') { state = 'playing'; timeLeft = 30; return; }
        if (state === 'over') { reset(); return; }
        shots++;
        if (Math.hypot(p.x - target.x, p.y - target.y) <= target.r + 3) {
          score++;
          api.sfx('pop');
          for (let i = 0; i < 14; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = A.rand(30, 190);
            particles.push({ x: target.x, y: target.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: A.rand(0.25, 0.6), max: 0.6, color: i % 2 ? '#22d3ee' : '#f472b6', size: A.rand(2, 4) });
          }
          newTarget();
        } else {
          api.sfx('move');
        }
        hud();
      }

      api.pointer(view, {
        down: p => shoot(p),
        move: p => { crosshair = p; }
      });

      reset();

      api.loop(dt => {
        time += dt;
        if (state === 'playing') {
          timeLeft -= dt;
          if (timeLeft <= 0) {
            timeLeft = 0;
            state = 'over';
            api.sfx('win');
            newBest = api.submit(score);
          }
          target.x += target.vx * dt;
          target.y += target.vy * dt;
          if (target.x < target.r + 20) { target.x = target.r + 20; target.vx *= -1; }
          if (target.x > W - target.r - 20) { target.x = W - target.r - 20; target.vx *= -1; }
          if (target.y < target.r + 20) { target.y = target.r + 20; target.vy *= -1; }
          if (target.y > H - target.r - 20) { target.y = H - target.r - 20; target.vy *= -1; }
          hud();
        }

        for (const p of particles) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vx *= 0.95; p.vy *= 0.95;
          p.life -= dt;
        }
        particles = particles.filter(p => p.life > 0);

        /* ---------- draw ---------- */
        const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.7);
        bg.addColorStop(0, '#0d1b2a');
        bg.addColorStop(1, '#050a12');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(34,211,238,0.07)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= W; x += 30) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
        for (let y = 0; y <= H; y += 30) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }

        // target rings
        if (state !== 'over') {
          const pulse = 1 + Math.sin(time * 5) * 0.03;
          const rings = [
            [target.r * pulse, 'rgba(244,114,182,0.9)', 'rgba(244,114,182,0.15)'],
            [target.r * 0.68, 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0.1)'],
            [target.r * 0.34, 'rgba(34,211,238,0.95)', 'rgba(34,211,238,0.2)']
          ];
          for (const [r, stroke, fill] of rings) {
            ctx.fillStyle = fill;
            ctx.beginPath(); ctx.arc(target.x, target.y, r, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(target.x, target.y, r, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.save();
          ctx.shadowColor = 'rgba(244,114,182,0.8)';
          ctx.shadowBlur = 24;
          ctx.strokeStyle = 'rgba(244,114,182,0.5)';
          ctx.beginPath(); ctx.arc(target.x, target.y, target.r + 8, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;

        // crosshair
        if (crosshair) {
          ctx.strokeStyle = 'rgba(34,211,238,0.85)';
          ctx.lineWidth = 1.5;
          const c = crosshair;
          const gap = 6, len = 14;
          ctx.beginPath();
          ctx.moveTo(c.x - gap - len, c.y); ctx.lineTo(c.x - gap, c.y);
          ctx.moveTo(c.x + gap, c.y); ctx.lineTo(c.x + gap + len, c.y);
          ctx.moveTo(c.x, c.y - gap - len); ctx.lineTo(c.x, c.y - gap);
          ctx.moveTo(c.x, c.y + gap); ctx.lineTo(c.x, c.y + gap + len);
          ctx.stroke();
          ctx.beginPath(); ctx.arc(c.x, c.y, 3, 0, Math.PI * 2); ctx.stroke();
        }

        // big timer ring while playing
        if (state === 'playing') {
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          A.roundRect(ctx, 30, 22, W - 60, 6, 3); ctx.fill();
          ctx.fillStyle = timeLeft < 6 ? '#fb7185' : '#22d3ee';
          A.roundRect(ctx, 30, 22, (W - 60) * (timeLeft / 30), 6, 3); ctx.fill();
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(4,8,14,0.6)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#22d3ee';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('TARGET RUSH', W / 2, H / 2 - 34);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Click the bullseyes. 30 seconds. Make them count.', W / 2, H / 2 + 4);
          ctx.fillStyle = '#f472b6';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Click anywhere to start', W / 2, H / 2 + 42);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,8,14,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          const acc = shots ? Math.round(score / shots * 100) : 0;
          ctx.fillStyle = '#f472b6';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('TIME!', W / 2, H / 2 - 34);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 34px "Segoe UI", sans-serif';
          ctx.fillText(score + ' hits', W / 2, H / 2 + 12);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '700 16px "Segoe UI", sans-serif';
          ctx.fillText(acc + '% accuracy' + (newBest ? '  ·  ★ NEW BEST ★' : ''), W / 2, H / 2 + 44);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to run it back', W / 2, H / 2 + 80);
          ctx.textAlign = 'left';
        }
      });
    }
  });

  /* ============================================================
     REFLEX
     ============================================================ */
  A.register({
    id: 'reflex',
    name: 'Reflex',
    emoji: '⚡',
    cat: 'Party',
    blurb: 'Green means go. Five rounds of pure nerves.',
    glow: '#4ade80',
    lowerIsBetter: true,
    fmtBest: v => (v / 1000).toFixed(2) + 's avg',
    mount(root, api) {
      const wrap = A.el('div', 'reflex-wrap');
      const head = A.el('div', 'reflex-head', '<span class="reflex-round">Round 1 / 5</span><span class="reflex-state">Take a breath</span>');
      const pad = A.el('button', 'reflex-pad idle', 'Click to start');
      pad.type = 'button';
      const timesEl = A.el('div', 'reflex-times');
      wrap.append(head, pad, timesEl);
      root.appendChild(wrap);

      const roundEl = head.querySelector('.reflex-round');
      const stateEl = head.querySelector('.reflex-state');
      let times = [], state = 'idle', token = 0, t0 = 0;

      function paintTimes() {
        timesEl.innerHTML = times.map((t, i) => '<span class="reflex-chip">R' + (i + 1) + ' · ' + t + ' ms</span>').join('');
      }

      function setPad(cls, text) {
        pad.className = 'reflex-pad ' + cls;
        pad.textContent = text;
      }

      function beginRound() {
        state = 'waiting';
        setPad('waiting', 'Wait for green…');
        stateEl.textContent = 'Breathe';
        roundEl.textContent = 'Round ' + (times.length + 1) + ' / 5';
        const my = ++token;
        api.timeout(() => {
          if (my !== token || state !== 'waiting') return;
          state = 'go';
          setPad('go', 'CLICK!');
          stateEl.textContent = 'NOW';
          t0 = performance.now();
        }, A.rand(1100, 3300));
      }

      function finish() {
        state = 'done';
        const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
        const isBest = api.submit(avg);
        setPad('idle', 'Play again');
        stateEl.textContent = 'Done';
        roundEl.textContent = 'Average ' + avg + ' ms';
        timesEl.innerHTML =
          times.map((t, i) => '<span class="reflex-chip">R' + (i + 1) + ' · ' + t + ' ms</span>').join('') +
          '<div class="reflex-result"><div class="big">' + avg + ' ms</div><p>Average across 5 rounds' + (isBest ? ' · ★ NEW BEST ★' : '') + '</p></div>';
      }

      pad.addEventListener('click', () => {
        if (state === 'idle' || state === 'done') {
          times = [];
          paintTimes();
          api.sfx('click');
          beginRound();
        } else if (state === 'waiting') {
          token++;
          state = 'early';
          setPad('early', 'Too soon!');
          stateEl.textContent = 'Patience…';
          api.sfx('buzzer');
          api.timeout(() => { if (state === 'early') beginRound(); }, 850);
        } else if (state === 'go') {
          const ms = Math.round(performance.now() - t0);
          times.push(ms);
          paintTimes();
          api.sfx('tick');
          if (times.length >= 5) {
            finish();
          } else {
            state = 'between';
            setPad('idle', 'Next round…');
            stateEl.textContent = ms + ' ms';
            api.timeout(beginRound, 550);
          }
        }
      });
    }
  });

  /* ============================================================
     SIMON
     ============================================================ */
  A.register({
    id: 'simon',
    name: 'Simon',
    emoji: '🧠',
    cat: 'Party',
    blurb: 'Watch the pattern. Repeat it. Survive.',
    glow: '#a78bfa',
    fmtBest: v => 'round ' + v,
    mount(root, api) {
      const W = 420, H = 420, M = 26, GAP = 14, S = (W - M * 2 - GAP) / 2;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const PADS = [
        { color: '#22d3ee', freq: 261.63, x: M, y: M },
        { color: '#f472b6', freq: 329.63, x: M + S + GAP, y: M },
        { color: '#fbbf24', freq: 392.0, x: M, y: M + S + GAP },
        { color: '#4ade80', freq: 523.25, x: M + S + GAP, y: M + S + GAP }
      ];
      let sequence = [], index = 0, completed = 0, state = 'ready';
      let activePad = -1, pressFlash = [0, 0, 0, 0], token = 0, newBest = false, time = 0;

      function playSeq() {
        state = 'watch';
        const my = ++token;
        const gap = Math.max(400, 600 - sequence.length * 22);
        sequence.forEach((padIdx, i) => {
          api.timeout(() => {
            if (my !== token) return;
            activePad = padIdx;
            pressFlash[padIdx] = 1;
            api.tone(PADS[padIdx].freq, 0.3, 'sine', 0.06);
            api.timeout(() => { if (my === token) activePad = -1; }, 340);
          }, 500 + i * gap);
        });
        api.timeout(() => {
          if (my !== token) return;
          state = 'input';
          index = 0;
        }, 500 + sequence.length * gap + 120);
      }

      function nextRound() {
        sequence.push(A.randInt(0, 3));
        playSeq();
      }

      function start() {
        sequence = [];
        index = 0;
        completed = 0;
        newBest = false;
        nextRound();
      }

      function pressPad(i) {
        if (state === 'ready' || state === 'over') { start(); return; }
        if (state !== 'input') return;
        pressFlash[i] = 1;
        api.tone(PADS[i].freq, 0.22, 'sine', 0.06);
        if (sequence[index] === i) {
          index++;
          if (index === sequence.length) {
            completed = sequence.length;
            state = 'between';
            api.sfx('match');
            api.timeout(nextRound, 780);
          }
        } else {
          state = 'over';
          token++;
          api.sfx('buzzer');
          newBest = api.submit(completed);
        }
      }

      api.pointer(view, {
        down: p => {
          for (let i = 0; i < 4; i++) {
            const pad = PADS[i];
            if (p.x >= pad.x && p.x <= pad.x + S && p.y >= pad.y && p.y <= pad.y + S) { pressPad(i); return; }
          }
        }
      });

      api.loop(dt => {
        time += dt;
        for (let i = 0; i < 4; i++) pressFlash[i] = Math.max(0, pressFlash[i] - dt * 4);

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, '#0b0718');
        bg.addColorStop(1, '#07050f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let i = 0; i < 4; i++) {
          const p = PADS[i];
          const lit = activePad === i ? 1 : pressFlash[i];
          ctx.save();
          if (lit > 0) {
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 30 * lit;
          }
          const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y + S);
          g.addColorStop(0, p.color);
          g.addColorStop(1, 'rgba(0,0,0,0.55)');
          ctx.globalAlpha = 0.55 + lit * 0.45;
          ctx.fillStyle = g;
          A.roundRect(ctx, p.x, p.y, S, S, 20);
          ctx.fill();
          ctx.restore();
          ctx.globalAlpha = 1;
          if (lit > 0) {
            ctx.fillStyle = 'rgba(255,255,255,' + lit * 0.35 + ')';
            A.roundRect(ctx, p.x, p.y, S, S, 20);
            ctx.fill();
          }
          ctx.strokeStyle = 'rgba(255,255,255,0.10)';
          ctx.lineWidth = 1.5;
          A.roundRect(ctx, p.x + 0.75, p.y + 0.75, S - 1.5, S - 1.5, 20);
          ctx.stroke();
        }

        // center hub
        ctx.fillStyle = '#07050f';
        ctx.beginPath(); ctx.arc(W / 2, H / 2, 56, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(W / 2, H / 2, 56, 0, Math.PI * 2); ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#eef2ff';
        ctx.font = '900 26px "Segoe UI", sans-serif';
        ctx.fillText(String(sequence.length), W / 2, H / 2 + 2);
        ctx.fillStyle = '#8b93ad';
        ctx.font = '700 10px "Segoe UI", sans-serif';
        ctx.fillText(state === 'input' ? 'YOUR TURN' : state === 'watch' ? 'WATCH' : 'ROUND', W / 2, H / 2 + 22);
        ctx.textAlign = 'left';

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,3,12,0.6)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#c4b5fd';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('SIMON', W / 2, H / 2 - 30);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Watch the pattern, then repeat it.', W / 2, H / 2 + 6);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to start', W / 2, H / 2 + 44);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,3,12,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText('MISMATCH', W / 2, H / 2 - 34);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText('Survived ' + completed + ' round' + (completed === 1 ? '' : 's'), W / 2, H / 2 + 4);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 34);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to try again', W / 2, H / 2 + 70);
          ctx.textAlign = 'left';
        }
      });
    }
  });

  /* ============================================================
     WORD SPRINT
     ============================================================ */
  A.register({
    id: 'word-sprint',
    name: 'Word Sprint',
    emoji: '⌨️',
    cat: 'Party',
    blurb: 'Thirty seconds of typing. Keep it clean.',
    glow: '#a78bfa',
    fmtBest: v => v + ' wpm',
    mount(root, api) {
      const WORDS = ('the quick brown fox jumps over lazy dog and then some more words appear because typing is fun when your fingers fly across the keyboard like tiny dancers in a neon city at midnight speed accuracy rhythm flow focus calm steady bright sharp smooth fast clean crisp swift vivid pulse beat drive glide spark').split(' ');
      const wrap = A.el('div', 'ws-wrap');
      const stats = A.el('div', 'ws-stats', '<span>Time <b class="ws-time">30.0</b>s</span><span>Words <b class="ws-count">0</b></span><span>WPM <b class="ws-wpm">0</b></span>');
      const wordEl = A.el('div', 'ws-word');
      const bar = A.el('div', 'ws-bar', '<i></i>');
      const input = document.createElement('input');
      input.className = 'ws-input';
      input.type = 'text';
      input.placeholder = 'Start typing…';
      input.autocomplete = 'off';
      input.autocapitalize = 'off';
      input.spellcheck = false;
      input.setAttribute('aria-label', 'Type the word');
      const result = A.el('div', 'ws-result');
      wrap.append(stats, wordEl, bar, input, result);
      root.appendChild(wrap);

      const timeEl = stats.querySelector('.ws-time');
      const countEl = stats.querySelector('.ws-count');
      const wpmEl = stats.querySelector('.ws-wpm');
      const barFill = bar.querySelector('i');

      let queue = [], word = '', wordsDone = 0, totalChars = 0, state = 'ready', startTime = 0;

      function nextWord() {
        if (!queue.length) queue = A.shuffle(WORDS.slice());
        word = queue.pop();
        wordEl.innerHTML = word;
        input.value = '';
        input.classList.remove('bad');
      }

      function wpm() {
        if (!startTime) return 0;
        const elapsed = Math.min(30, (performance.now() - startTime) / 1000);
        if (elapsed < 1) return 0;
        return Math.round((totalChars / 5) / (elapsed / 60));
      }

      function end() {
        state = 'done';
        input.disabled = true;
        const score = wpm();
        const isBest = api.submit(score);
        result.innerHTML = '<div class="ws-final"><div class="big">' + score + ' WPM</div><p>' + wordsDone + ' words · ' + (isBest ? '★ NEW BEST ★' : 'nice sprint') + '</p><button class="btn primary" type="button">Go again</button></div>';
        result.querySelector('button').addEventListener('click', restart);
        api.sfx('win');
      }

      function restart() {
        wordsDone = 0;
        totalChars = 0;
        startTime = 0;
        state = 'ready';
        input.disabled = false;
        input.value = '';
        result.innerHTML = '';
        countEl.textContent = '0';
        wpmEl.textContent = '0';
        timeEl.textContent = '30.0';
        barFill.style.width = '100%';
        nextWord();
        input.focus();
      }

      input.addEventListener('input', () => {
        if (state === 'done') return;
        if (input.value.startsWith(' ')) input.value = input.value.replace(/^ +/, '');
        const v = input.value.toLowerCase();
        if (state === 'ready' && v.length) {
          state = 'playing';
          startTime = performance.now();
        }
        if (state !== 'playing') return;
        if (v === word) {
          wordsDone++;
          totalChars += word.length + 1;
          countEl.textContent = wordsDone;
          api.sfx('tick');
          nextWord();
        } else if (word.startsWith(v)) {
          input.classList.remove('bad');
          wordEl.innerHTML = '<span class="done">' + word.slice(0, v.length) + '</span>' + word.slice(v.length);
        } else {
          input.classList.add('bad');
        }
      });

      api.interval(() => {
        if (state !== 'playing') return;
        const elapsed = (performance.now() - startTime) / 1000;
        const left = Math.max(0, 30 - elapsed);
        timeEl.textContent = left.toFixed(1);
        barFill.style.width = (left / 30 * 100) + '%';
        wpmEl.textContent = wpm();
        if (left <= 0) end();
      }, 100);

      nextWord();
      input.focus();
    }
  });

  /* ============================================================
     HUE HUNT
     ============================================================ */
  A.register({
    id: 'hue-hunt',
    name: 'Hue Hunt',
    emoji: '🎨',
    cat: 'Party',
    blurb: 'One tile is lying about its color. Find it.',
    glow: '#f472b6',
    fmtBest: v => v + ' rounds',
    mount(root, api) {
      const W = 440, H = 490;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const BX = 20, BY = 66, BS = W - 40;
      let size, odd, baseHue, baseL, delta, lives, score, state, timeLeft, maxTime, time, flash, flashGood, newBest;

      function hud() {
        api.hud('Round <b class="hud-score">' + (score + 1) + '</b> · Lives <b class="hud-lives">' + '♥'.repeat(Math.max(0, lives)) + '</b>');
      }

      function reset() {
        lives = 3;
        score = 0;
        state = 'ready';
        time = 0;
        flash = 0;
        newBest = false;
        setupRound();
        hud();
      }

      function setupRound() {
        size = Math.min(8, 3 + Math.floor(score / 2));
        odd = A.randInt(0, size * size - 1);
        baseHue = A.randInt(0, 360);
        baseL = A.rand(44, 62);
        delta = Math.max(2.4, 13 - score * 0.65);
        maxTime = Math.max(2.2, 5.2 - score * 0.16);
        timeLeft = maxTime;
      }

      function tap(p) {
        if (state === 'ready') { state = 'playing'; return; }
        if (state === 'over') { reset(); return; }
        const cell = BS / size;
        const c = Math.floor((p.x - BX) / cell);
        const r = Math.floor((p.y - BY) / cell);
        if (r < 0 || r >= size || c < 0 || c >= size) return;
        if (r * size + c === odd) {
          score++;
          flash = 0.28;
          flashGood = true;
          api.sfx('match');
          setupRound();
          hud();
        } else {
          miss();
        }
      }

      function miss() {
        lives--;
        flash = 0.4;
        flashGood = false;
        api.sfx('buzzer');
        hud();
        if (lives <= 0) {
          state = 'over';
          api.sfx('lose');
          newBest = api.submit(score);
        } else {
          setupRound();
        }
      }

      api.pointer(view, { down: tap });

      reset();

      api.loop(dt => {
        time += dt;
        flash = Math.max(0, flash - dt);

        if (state === 'playing') {
          timeLeft -= dt;
          if (timeLeft <= 0) miss();
        }
        if (state === 'ready' && (keys.hit('Space') || keys.hit('Enter'))) state = 'playing';
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#131020');
        bg.addColorStop(1, '#08060e');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // timer
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        A.roundRect(ctx, BX, 30, BS, 10, 5);
        ctx.fill();
        if (state === 'playing') {
          const f = Math.max(0, timeLeft / maxTime);
          ctx.fillStyle = f > 0.35 ? '#22d3ee' : '#fb7185';
          A.roundRect(ctx, BX, 30, BS * f, 10, 5);
          ctx.fill();
        }

        const cell = BS / size;
        const gap = size >= 7 ? 3 : size >= 5 ? 4 : 6;
        const oddL = A.clamp(baseL + (score % 2 === 0 ? delta : -delta), 12, 88);
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            const i = r * size + c;
            const isOdd = i === odd;
            const l = isOdd ? oddL : baseL;
            ctx.fillStyle = 'hsl(' + baseHue + ' 62% ' + l + '%)';
            A.roundRect(ctx, BX + c * cell + gap / 2, BY + r * cell + gap / 2, cell - gap, cell - gap, Math.min(14, cell * 0.18));
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.05)';
            A.roundRect(ctx, BX + c * cell + gap / 2 + 2, BY + r * cell + gap / 2 + 2, cell - gap - 4, 3, 2);
            ctx.fill();
          }
        }

        if (flash > 0) {
          ctx.fillStyle = flashGood ? 'rgba(52,211,153,' + flash * 0.5 + ')' : 'rgba(251,113,133,' + flash * 0.55 + ')';
          ctx.fillRect(0, 0, W, H);
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,4,10,0.62)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          const g = ctx.createLinearGradient(80, 0, 360, 0);
          g.addColorStop(0, '#f472b6');
          g.addColorStop(1, '#22d3ee');
          ctx.fillStyle = g;
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('HUE HUNT', W / 2, H / 2 - 34);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Find the tile that does not match.', W / 2, H / 2 + 6);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to start', W / 2, H / 2 + 44);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,4,10,0.7)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('COLORBLIND', W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 26px "Segoe UI", sans-serif';
          ctx.fillText(score + ' rounds', W / 2, H / 2 + 12);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 42);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to try again', W / 2, H / 2 + 78);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     PERFECT TIMING
     ============================================================ */
  A.register({
    id: 'perfect-timing',
    name: 'Perfect Timing',
    emoji: '⏱️',
    cat: 'Party',
    blurb: 'Stop the marker in the zone. Easier said than done.',
    glow: '#22d3ee',
    fmtBest: v => v + ' rounds',
    mount(root, api) {
      const W = 480, H = 320;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const bar = { x: 40, y: 190, w: 400, h: 26 };

      let pos, dir, speed, target, lives, score, state, time, flash, flashT, cooldown, newBest, lastResult;

      function hud() {
        api.hud('Round <b class="hud-score">' + (score + 1) + '</b> · Lives <b class="hud-lives">' + '♥'.repeat(Math.max(0, lives)) + '</b>');
      }

      function reset() {
        lives = 3;
        score = 0;
        state = 'ready';
        time = 0;
        flash = 0;
        flashT = 0;
        cooldown = 0;
        newBest = false;
        lastResult = '';
        newRound();
        hud();
      }

      function newRound() {
        pos = 0;
        dir = 1;
        speed = Math.min(1.3, 0.6 + score * 0.045);
        target = {
          center: A.rand(0.24, 0.76),
          w: Math.max(0.06, 0.21 - score * 0.013)
        };
      }

      function stop() {
        if (state === 'ready') { state = 'playing'; return; }
        if (state === 'over') { reset(); return; }
        if (cooldown > 0) return;
        const d = Math.abs(pos - target.center);
        if (d <= target.w / 2) {
          const perfect = d <= target.w * 0.18;
          score += perfect ? 2 : 1;
          lastResult = perfect ? 'PERFECT!' : 'NICE!';
          flash = 1; flashT = 0.4; cooldown = 0.45;
          api.sfx(perfect ? 'coin' : 'match');
          newRound();
          hud();
        } else {
          lives--;
          lastResult = 'MISS';
          flash = -1; flashT = 0.5; cooldown = 0.55;
          api.sfx('buzzer');
          hud();
          if (lives <= 0) {
            state = 'over';
            api.sfx('lose');
            newBest = api.submit(score);
          } else {
            newRound();
          }
        }
      }

      api.pointer(view, { down: stop });
      api.onKey(e => {
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) stop();
      });

      reset();

      api.loop(dt => {
        time += dt;
        cooldown = Math.max(0, cooldown - dt);
        flashT = Math.max(0, flashT - dt);

        if (state === 'playing') {
          pos += dir * speed * dt;
          if (pos >= 1) { pos = 1; dir = -1; }
          if (pos <= 0) { pos = 0; dir = 1; }
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0d1220');
        bg.addColorStop(1, '#060810');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(139,147,173,0.6)';
        ctx.font = '800 12px "Segoe UI", sans-serif';
        ctx.fillText('STOP THE MARKER INSIDE THE ZONE', W / 2, 76);

        // big score
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = '900 62px "Segoe UI", sans-serif';
        ctx.fillText(String(score), W / 2, 140);
        ctx.fillStyle = 'rgba(139,147,173,0.7)';
        ctx.font = '700 12px "Segoe UI", sans-serif';
        ctx.fillText('ROUNDS', W / 2, 160);

        // bar
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        A.roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 13);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 1;
        A.roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 13);
        ctx.stroke();

        const tx = bar.x + (target.center - target.w / 2) * bar.w;
        const tw = target.w * bar.w;
        const tg = ctx.createLinearGradient(tx, 0, tx + tw, 0);
        tg.addColorStop(0, 'rgba(34,211,238,0.45)');
        tg.addColorStop(0.5, 'rgba(52,211,153,0.85)');
        tg.addColorStop(1, 'rgba(34,211,238,0.45)');
        ctx.fillStyle = tg;
        A.roundRect(ctx, tx, bar.y, tw, bar.h, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(52,211,153,0.8)';
        ctx.lineWidth = 1.5;
        A.roundRect(ctx, tx, bar.y, tw, bar.h, 8);
        ctx.stroke();

        // ticks
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        for (let i = 1; i < 10; i++) {
          const x = bar.x + (bar.w / 10) * i;
          ctx.beginPath(); ctx.moveTo(x, bar.y + 4); ctx.lineTo(x, bar.y + bar.h - 4); ctx.stroke();
        }

        const mx = bar.x + pos * bar.w;
        ctx.save();
        ctx.shadowColor = flash < 0 && flashT > 0 ? '#fb7185' : '#e0f2fe';
        ctx.shadowBlur = 22;
        ctx.fillStyle = '#f8fafc';
        A.roundRect(ctx, mx - 4, bar.y - 16, 8, bar.h + 32, 4);
        ctx.fill();
        ctx.restore();

        if (flashT > 0 && lastResult) {
          ctx.fillStyle = flash > 0 ? 'rgba(52,211,153,' + flashT + ')' : 'rgba(251,113,133,' + flashT + ')';
          ctx.font = '900 30px "Segoe UI", sans-serif';
          ctx.fillText(lastResult, W / 2, 272);
        }

        ctx.fillStyle = 'rgba(139,147,173,0.5)';
        ctx.font = '600 12px "Segoe UI", sans-serif';
        ctx.fillText('Space / click to stop', W / 2, 302);

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(4,6,12,0.62)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#e0f2fe';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('PERFECT TIMING', W / 2, H / 2 - 28);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Stop the sweeping marker inside the green zone.', W / 2, H / 2 + 10);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to start', W / 2, H / 2 + 48);
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,6,12,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('OUT OF TIME', W / 2, H / 2 - 28);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 26px "Segoe UI", sans-serif';
          ctx.fillText(score + ' rounds', W / 2, H / 2 + 14);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 44);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to retry', W / 2, H / 2 + 80);
        }

        ctx.textAlign = 'left';
        keys.end();
      });
    }
  });
})();
