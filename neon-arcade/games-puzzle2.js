/* NEON ARCADE — puzzle games, volume 2 */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     GEM CASCADE (match-3)
     ============================================================ */
  A.register({
    id: 'gem-cascade',
    name: 'Gem Cascade',
    emoji: '💎',
    cat: 'Puzzle',
    blurb: 'Swap gems, match three, chain the cascade.',
    glow: '#22d3ee',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 480, H = 520, N = 8, CELL = 52, BX = (W - N * CELL) / 2, BY = 64;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const TYPES = 6;
      const GEMS = [
        { c: '#f472b6', s: 'diamond' },
        { c: '#22d3ee', s: 'circle' },
        { c: '#fbbf24', s: 'star' },
        { c: '#4ade80', s: 'triangle' },
        { c: '#a78bfa', s: 'hex' },
        { c: '#fb923c', s: 'square' }
      ];

      let grid, score, combo, state, sel, timeLeft, resolveT, particles, newBest, lastHud;

      function fillCell(r, c) {
        const banned = new Set();
        if (c >= 2 && grid[r][c - 1] === grid[r][c - 2]) banned.add(grid[r][c - 1]);
        if (r >= 2 && grid[r - 1][c] === grid[r - 2][c]) banned.add(grid[r - 1][c]);
        const opts = [];
        for (let t = 0; t < TYPES; t++) if (!banned.has(t)) opts.push(t);
        return A.pick(opts);
      }

      function reset() {
        grid = Array.from({ length: N }, () => Array(N).fill(-1));
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) grid[r][c] = fillCell(r, c);
        score = 0;
        combo = 1;
        state = 'ready';
        sel = null;
        timeLeft = 60;
        resolveT = 0;
        particles = [];
        newBest = false;
        lastHud = '';
        hud();
      }

      function hud() {
        const s = 'Score <b class="hud-score">' + score + '</b> · Combo <b>x' + combo + '</b> · Time <b>' + Math.ceil(Math.max(0, timeLeft)) + 's</b>';
        if (s !== lastHud) { lastHud = s; api.hud(s); }
      }

      function findMatches() {
        const m = new Set();
        for (let r = 0; r < N; r++) {
          let run = 1;
          for (let c = 1; c <= N; c++) {
            if (c < N && grid[r][c] >= 0 && grid[r][c] === grid[r][c - 1]) run++;
            else {
              if (run >= 3) for (let k = c - run; k < c; k++) m.add(r * N + k);
              run = 1;
            }
          }
        }
        for (let c = 0; c < N; c++) {
          let run = 1;
          for (let r = 1; r <= N; r++) {
            if (r < N && grid[r][c] >= 0 && grid[r][c] === grid[r - 1][c]) run++;
            else {
              if (run >= 3) for (let k = r - run; k < r; k++) m.add(k * N + c);
              run = 1;
            }
          }
        }
        return m;
      }

      function dropAndFill() {
        for (let c = 0; c < N; c++) {
          const col = [];
          for (let r = N - 1; r >= 0; r--) if (grid[r][c] >= 0) col.push(grid[r][c]);
          for (let i = 0; i < N; i++) {
            grid[N - 1 - i][c] = i < col.length ? col[i] : A.randInt(0, TYPES - 1);
          }
        }
      }

      function hasMoves() {
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          for (const [dr, dc] of [[1, 0], [0, 1]]) {
            const rr = r + dr, cc = c + dc;
            if (rr >= N || cc >= N) continue;
            const t = grid[r][c]; grid[r][c] = grid[rr][cc]; grid[rr][cc] = t;
            const ok = findMatches().size > 0;
            const t2 = grid[r][c]; grid[r][c] = grid[rr][cc]; grid[rr][cc] = t2;
            if (ok) return true;
          }
        }
        return false;
      }

      function reshuffle() {
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) grid[r][c] = fillCell(r, c);
        if (!hasMoves()) reshuffle();
      }

      function tapCell(r, c) {
        if (!sel) { sel = { r, c }; api.sfx('click'); return; }
        if (sel.r === r && sel.c === c) { sel = null; return; }
        if (Math.abs(sel.r - r) + Math.abs(sel.c - c) !== 1) { sel = { r, c }; api.sfx('click'); return; }
        const sr = sel.r, sc = sel.c;
        sel = null;
        const t = grid[sr][sc]; grid[sr][sc] = grid[r][c]; grid[r][c] = t;
        if (findMatches().size) {
          state = 'resolving';
          combo = 1;
          resolveT = 0.12;
          api.sfx('flip');
        } else {
          const t2 = grid[sr][sc]; grid[sr][sc] = grid[r][c]; grid[r][c] = t2;
          api.sfx('move');
        }
      }

      api.pointer(view, {
        down: p => {
          if (state === 'ready') { state = 'idle'; return; }
          if (state === 'over') { reset(); return; }
          if (state !== 'idle') return;
          const c = Math.floor((p.x - BX) / CELL);
          const r = Math.floor((p.y - BY) / CELL);
          if (r >= 0 && r < N && c >= 0 && c < N) tapCell(r, c);
        }
      });

      function gemPath(shape, s) {
        switch (shape) {
          case 'circle': ctx.arc(0, 0, s * 0.44, 0, Math.PI * 2); break;
          case 'square': A.roundRect(ctx, -s * 0.38, -s * 0.38, s * 0.76, s * 0.76, 6); break;
          case 'diamond':
            ctx.moveTo(0, -s * 0.48); ctx.lineTo(s * 0.42, 0); ctx.lineTo(0, s * 0.48); ctx.lineTo(-s * 0.42, 0); ctx.closePath(); break;
          case 'triangle':
            ctx.moveTo(0, -s * 0.46); ctx.lineTo(s * 0.44, s * 0.36); ctx.lineTo(-s * 0.44, s * 0.36); ctx.closePath(); break;
          case 'hex':
            for (let i = 0; i < 6; i++) {
              const a = Math.PI / 3 * i - Math.PI / 6;
              const px = Math.cos(a) * s * 0.44, py = Math.sin(a) * s * 0.44;
              if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
            }
            ctx.closePath(); break;
          case 'star':
            for (let i = 0; i < 10; i++) {
              const a = -Math.PI / 2 + i * Math.PI / 5;
              const rr = i % 2 ? s * 0.2 : s * 0.48;
              const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
              if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
            }
            ctx.closePath(); break;
        }
      }

      function drawGem(type, x, y, size, alpha) {
        const g = GEMS[type];
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = alpha == null ? 1 : alpha;
        ctx.shadowColor = g.c;
        ctx.shadowBlur = 10;
        ctx.fillStyle = g.c;
        ctx.beginPath();
        gemPath(g.s, size);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(-size * 0.12, -size * 0.14, size * 0.075, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      reset();

      api.loop(dt => {
        if (state === 'idle' || state === 'resolving') {
          timeLeft -= dt;
          if (timeLeft <= 0) {
            timeLeft = 0;
            state = 'over';
            api.sfx('lose');
            newBest = api.submit(score);
          }
          hud();
        }

        if (state === 'resolving') {
          resolveT -= dt;
          if (resolveT <= 0) {
            const m = findMatches();
            if (m.size) {
              for (const idx of m) {
                const r = Math.floor(idx / N), c = idx % N;
                const col = GEMS[grid[r][c]].c;
                for (let k = 0; k < 5; k++) {
                  particles.push({ x: BX + c * CELL + CELL / 2, y: BY + r * CELL + CELL / 2, vx: A.rand(-120, 120), vy: A.rand(-160, 20), life: A.rand(0.2, 0.5), max: 0.5, color: col, size: A.rand(2, 4) });
                }
                grid[r][c] = -1;
              }
              score += m.size * 10 * combo;
              combo++;
              dropAndFill();
              resolveT = 0.16;
              api.sfx('pop');
            } else {
              combo = 1;
              state = 'idle';
              if (!hasMoves()) reshuffle();
            }
            hud();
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
        bg.addColorStop(0, '#0d1024');
        bg.addColorStop(1, '#060812');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // timer bar
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        A.roundRect(ctx, BX, 28, N * CELL, 8, 4); ctx.fill();
        ctx.fillStyle = timeLeft > 15 ? '#22d3ee' : '#fb7185';
        A.roundRect(ctx, 0, 0, 0, 0, 0);
        if (timeLeft > 0) {
          A.roundRect(ctx, BX, 28, N * CELL * (timeLeft / 60), 8, 4);
          ctx.fill();
        }

        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        A.roundRect(ctx, BX - 8, BY - 8, N * CELL + 16, N * CELL + 16, 18);
        ctx.fill();

        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const x = BX + c * CELL, y = BY + r * CELL;
          ctx.fillStyle = 'rgba(255,255,255,0.035)';
          A.roundRect(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 8);
          ctx.fill();
          if (grid[r][c] >= 0) drawGem(grid[r][c], x + CELL / 2, y + CELL / 2, CELL - 10);
        }

        if (sel) {
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = 2.5;
          A.roundRect(ctx, BX + sel.c * CELL + 3, BY + sel.r * CELL + 3, CELL - 6, CELL - 6, 9);
          ctx.stroke();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,6,14,0.62)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          const g = ctx.createLinearGradient(90, 0, 390, 0);
          g.addColorStop(0, '#22d3ee');
          g.addColorStop(1, '#a78bfa');
          ctx.fillStyle = g;
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('GEM CASCADE', W / 2, H / 2 - 34);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Swap adjacent gems to line up three or more.', W / 2, H / 2 + 4);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('Cascades multiply your combo. 60 seconds.', W / 2, H / 2 + 30);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap a gem to start', W / 2, H / 2 + 66);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,6,14,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('OUT OF TIME', W / 2, H / 2 - 30);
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
          ctx.fillText('Tap to play again', W / 2, H / 2 + 78);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     SOKOBAN
     ============================================================ */
  A.register({
    id: 'sokoban',
    name: 'Sokoban',
    emoji: '📦',
    cat: 'Puzzle',
    blurb: 'Push every crate onto a dot. Think before you shove.',
    glow: '#fbbf24',
    lowerIsBetter: true,
    fmtBest: v => v + ' moves',
    mount(root, api) {
      const LEVELS = [
        ['#######', '#     #', '# @$. #', '#     #', '#######'],
        ['#######', '#     #', '#  .  #', '#  $  #', '#  @  #', '#     #', '#######'],
        ['########', '#      #', '#  #   #', '#  $ . #', '#  @   #', '#      #', '########'],
        ['#########', '#       #', '#  . .  #', '#  $ $  #', '#   @   #', '#       #', '#########'],
        ['#########', '#       #', '# .$  $ #', '#   @   #', '#  .    #', '#       #', '#########'],
        ['##########', '#        #', '#  $ .   #', '#  # #   #', '#  @     #', '#        #', '##########']
      ];
      const W = 480, H = 480;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let level, walls, goals, boxes, player, moves, totalMoves, history, state, clearT, newBest, moveCd, time;

      const bar = A.el('div', 'mini-bar');
      const undoBtn = A.el('button', 'btn small', '↶ Undo');
      const reBtn = A.el('button', 'btn small', '↻ Restart level');
      undoBtn.type = reBtn.type = 'button';
      bar.append(undoBtn, reBtn);
      root.appendChild(bar);
      undoBtn.addEventListener('click', undo);
      reBtn.addEventListener('click', loadLevel);

      function hud() {
        api.hud('Level <b class="hud-score">' + level + '/' + LEVELS.length + '</b> · Moves <b>' + (totalMoves + moves) + '</b> · Boxes <b>' + boxes.filter(b => goals.has(b.r + ',' + b.c)).length + '/' + boxes.length + '</b>');
      }

      function loadLevel() {
        const rows = LEVELS[level - 1];
        const R = rows.length, C = Math.max(...rows.map(r => r.length));
        walls = Array.from({ length: R }, () => Array(C).fill(false));
        goals = new Set();
        boxes = [];
        moves = 0;
        history = [];
        clearT = 0;
        for (let r = 0; r < R; r++) {
          for (let c = 0; c < C; c++) {
            const ch = rows[r][c] || ' ';
            if (ch === '#') walls[r][c] = true;
            if (ch === '.' || ch === '*' || ch === '+') goals.add(r + ',' + c);
            if (ch === '$' || ch === '*') boxes.push({ r, c });
            if (ch === '@' || ch === '+') player = { r, c };
          }
        }
        hud();
      }

      function reset() {
        level = 1;
        moves = 0;
        totalMoves = 0;
        state = 'ready';
        newBest = false;
        moveCd = 0;
        time = 0;
        loadLevel();
      }

      function snapshot() {
        history.push({ player: { ...player }, boxes: boxes.map(b => ({ ...b })) });
        if (history.length > 250) history.shift();
      }

      function undo() {
        if (!history.length || state !== 'playing') return;
        const s = history.pop();
        player = s.player;
        boxes = s.boxes;
        moves = Math.max(0, moves - 1);
        api.sfx('move');
        hud();
      }

      function boxAt(r, c) {
        return boxes.find(b => b.r === r && b.c === c);
      }

      function move(dr, dc) {
        if (state === 'ready') { state = 'playing'; return; }
        if (state !== 'playing' || moveCd > 0 || clearT > 0) return;
        const nr = player.r + dr, nc = player.c + dc;
        if (walls[nr] && walls[nr][nc]) return;
        if (walls[nr] === undefined || walls[nr][nc]) return;
        const box = boxAt(nr, nc);
        if (box) {
          const br = nr + dr, bc = nc + dc;
          if (walls[br] === undefined || walls[br][bc] || boxAt(br, bc)) return;
          snapshot();
          box.r = br; box.c = bc;
          api.sfx('drop');
        } else {
          snapshot();
          api.sfx('move');
        }
        player.r = nr; player.c = nc;
        moves++;
        moveCd = 0.11;
        hud();
        if (boxes.every(b => goals.has(b.r + ',' + b.c))) {
          if (level >= LEVELS.length) {
            state = 'over';
            api.sfx('win');
            newBest = api.submit(totalMoves + moves);
          } else {
            api.sfx('win');
            totalMoves += moves;
            clearT = 0.9;
          }
        }
      }

      api.pointer(view, { down: () => { if (state === 'over') reset(); else if (state === 'ready') state = 'playing'; } });
      api.controls(keys, [
        { label: '▲', code: 'ArrowUp', aria: 'Move up' },
        { label: '◀', code: 'ArrowLeft', aria: 'Move left' },
        { label: '▼', code: 'ArrowDown', aria: 'Move down' },
        { label: '▶', code: 'ArrowRight', aria: 'Move right' }
      ]);

      reset();

      api.loop(dt => {
        time += dt;
        moveCd = Math.max(0, moveCd - dt);

        if (clearT > 0) {
          clearT -= dt;
          if (clearT <= 0) { level++; loadLevel(); state = 'playing'; }
        }

        if (state === 'ready' && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].some(k => keys.hit(k))) state = 'playing';
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        if (state === 'playing') {
          if (keys.down('ArrowUp') || keys.down('KeyW')) move(-1, 0);
          else if (keys.down('ArrowDown') || keys.down('KeyS')) move(1, 0);
          else if (keys.down('ArrowLeft') || keys.down('KeyA')) move(0, -1);
          else if (keys.down('ArrowRight') || keys.down('KeyD')) move(0, 1);
          if (keys.hit('KeyZ')) undo();
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#12101f');
        bg.addColorStop(1, '#07060d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        const R = walls.length, C = walls[0].length;
        const max = 430;
        const cell = Math.floor(Math.min(max / C, max / R));
        const ox = (W - C * cell) / 2;
        const oy = (H - R * cell) / 2;

        for (let r = 0; r < R; r++) {
          for (let c = 0; c < C; c++) {
            const x = ox + c * cell, y = oy + r * cell;
            if (walls[r][c]) {
              const g = ctx.createLinearGradient(x, y, x, y + cell);
              g.addColorStop(0, '#3b3b52');
              g.addColorStop(1, '#1c1c2b');
              ctx.fillStyle = g;
              A.roundRect(ctx, x + 1, y + 1, cell - 2, cell - 2, 4);
              ctx.fill();
              ctx.fillStyle = 'rgba(255,255,255,0.08)';
              ctx.fillRect(x + 3, y + 3, cell - 6, 2);
            } else {
              ctx.fillStyle = 'rgba(255,255,255,0.025)';
              ctx.fillRect(x, y, cell, cell);
              if (goals.has(r + ',' + c)) {
                ctx.strokeStyle = 'rgba(251,191,36,0.55)';
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, cell * 0.16, 0, Math.PI * 2); ctx.stroke();
              }
            }
          }
        }

        for (const b of boxes) {
          const x = ox + b.c * cell, y = oy + b.r * cell;
          const onGoal = goals.has(b.r + ',' + b.c);
          ctx.save();
          ctx.shadowColor = onGoal ? 'rgba(52,211,153,0.8)' : 'rgba(251,191,36,0.4)';
          ctx.shadowBlur = 12;
          const g = ctx.createLinearGradient(x, y, x, y + cell);
          if (onGoal) { g.addColorStop(0, '#34d399'); g.addColorStop(1, '#065f46'); }
          else { g.addColorStop(0, '#fbbf24'); g.addColorStop(1, '#92400e'); }
          ctx.fillStyle = g;
          const pad = cell * 0.14;
          A.roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, 5);
          ctx.fill();
          ctx.restore();
          ctx.strokeStyle = 'rgba(0,0,0,0.3)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + pad + 3, y + cell / 2); ctx.lineTo(x + cell - pad - 3, y + cell / 2);
          ctx.moveTo(x + cell / 2, y + pad + 3); ctx.lineTo(x + cell / 2, y + cell - pad - 3);
          ctx.stroke();
        }

        const px = ox + player.c * cell + cell / 2;
        const py = oy + player.r * cell + cell / 2;
        ctx.save();
        ctx.shadowColor = 'rgba(34,211,238,0.8)';
        ctx.shadowBlur = 14;
        const pg = ctx.createRadialGradient(px - 4, py - 5, 2, px, py, cell * 0.3);
        pg.addColorStop(0, '#a5f3fc');
        pg.addColorStop(1, '#0891b2');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(px, py, cell * 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#04222b';
        ctx.beginPath(); ctx.arc(px - cell * 0.09, py - cell * 0.04, cell * 0.045, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(px + cell * 0.09, py - cell * 0.04, cell * 0.045, 0, Math.PI * 2); ctx.fill();

        if (clearT > 0) {
          ctx.fillStyle = 'rgba(52,211,153,0.18)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#34d399';
          ctx.font = '900 32px "Segoe UI", sans-serif';
          ctx.fillText('LEVEL CLEAR', W / 2, H / 2);
          ctx.textAlign = 'left';
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,4,10,0.66)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('SOKOBAN', W / 2, H / 2 - 46);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Push every crate onto a glowing dot.', W / 2, H / 2 - 6);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('A crate in a corner is a crate in a coffin.', W / 2, H / 2 + 20);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Arrows / WASD to move · Z to undo', W / 2, H / 2 + 56);
          ctx.fillText('Press a direction to start', W / 2, H / 2 + 80);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,4,10,0.74)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#34d399';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('ALL CLEAR!', W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText(moves + ' moves', W / 2, H / 2 + 12);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 42);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space to play again', W / 2, H / 2 + 78);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     TRAFFIC JAM (rush hour)
     ============================================================ */
  A.register({
    id: 'traffic-jam',
    name: 'Traffic Jam',
    emoji: '🚗',
    cat: 'Puzzle',
    blurb: 'Slide the cars, free the red one, beat the clock.',
    glow: '#fb7185',
    fmtBest: v => v + ' puzzles',
    mount(root, api) {
      const W = 480, H = 520, N = 6, CELL = 64, BX = 48, BY = 64;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const COLORS = ['#fbbf24', '#a78bfa', '#4ade80', '#22d3ee', '#fb923c', '#f472b6', '#60a5fa'];

      let cars, redIndex, selected, solved, timeLeft, state, time, newBest, minMoves, moves, lastHud;

      function occupancy(list, exclude) {
        const occ = Array(N * N).fill(false);
        list.forEach((car, i) => {
          if (i === exclude) return;
          for (let k = 0; k < car.len; k++) {
            const r = car.dir === 'v' ? car.pos + k : car.line;
            const c = car.dir === 'h' ? car.pos + k : car.line;
            occ[r * N + c] = true;
          }
        });
        return occ;
      }

      function canPlaceAt(list, i, newPos) {
        const car = list[i];
        if (newPos < 0 || newPos + car.len > N) return false;
        const occ = occupancy(list, i);
        for (let k = 0; k < car.len; k++) {
          const r = car.dir === 'v' ? newPos + k : car.line;
          const c = car.dir === 'h' ? newPos + k : car.line;
          if (occ[r * N + c]) return false;
        }
        return true;
      }

      function solveMin(list) {
        const n = list.length;
        const red = list.findIndex(c => c.red);
        const start = list.map(c => c.pos);
        const seen = new Set([start.join(',')]);
        const queue = [start];
        const depths = [0];
        let qi = 0, count = 0;
        while (qi < queue.length) {
          if (++count > 80000) return Infinity;
          const pos = queue[qi];
          const d = depths[qi];
          qi++;
          if (pos[red] + list[red].len >= N) return d;
          const occ = Array(N * N).fill(false);
          for (let i = 0; i < n; i++) {
            const car = list[i];
            for (let k = 0; k < car.len; k++) {
              const r = car.dir === 'v' ? pos[i] + k : car.line;
              const c = car.dir === 'h' ? pos[i] + k : car.line;
              occ[r * N + c] = true;
            }
          }
          for (let i = 0; i < n; i++) {
            const car = list[i];
            for (const delta of [-1, 1]) {
              const np = pos[i] + delta;
              if (np < 0 || np + car.len > N) continue;
              const idx = delta > 0 ? pos[i] + car.len : pos[i] - 1;
              const r = car.dir === 'v' ? idx : car.line;
              const c = car.dir === 'h' ? idx : car.line;
              if (occ[r * N + c]) continue;
              const next = pos.slice();
              next[i] = np;
              const kstr = next.join(',');
              if (seen.has(kstr)) continue;
              seen.add(kstr);
              queue.push(next);
              depths.push(d + 1);
            }
          }
        }
        return Infinity;
      }

      function fallback() {
        return [
          { line: 2, pos: 1, len: 2, dir: 'h', red: true, color: '#ef4444' },
          { line: 1, pos: 3, len: 2, dir: 'h', color: '#22d3ee' },
          { line: 3, pos: 0, len: 2, dir: 'h', color: '#fbbf24' },
          { line: 2, pos: 4, len: 2, dir: 'v', color: '#a78bfa' },
          { line: 4, pos: 4, len: 2, dir: 'h', color: '#4ade80' },
          { line: 0, pos: 5, len: 3, dir: 'v', color: '#fb923c' }
        ];
      }

      function generate(min) {
        for (let tries = 0; tries < 140; tries++) {
          const list = [];
          list.push({ line: 2, pos: A.randInt(0, 3), len: 2, dir: 'h', red: true, color: '#ef4444' });
          const want = A.randInt(7, 10);
          let guard = 0;
          while (list.length < want && guard++ < 220) {
            const dir = Math.random() < 0.5 ? 'h' : 'v';
            const len = Math.random() < 0.65 ? 2 : 3;
            const line = A.randInt(0, N - 1);
            const pos = A.randInt(0, N - len);
            const car = { line, pos, len, dir, color: A.pick(COLORS) };
            list.push(car);
            if (!canPlaceAt(list, list.length - 1, pos)) list.pop();
          }
          if (list.length < 6) continue;
          const m = solveMin(list);
          if (m >= min && m < 45) return list;
        }
        return fallback();
      }

      function hud() {
        const s = 'Moves <b>' + moves + '</b> · Solved <b class="hud-score">' + solved + '</b> · Time <b>' + Math.ceil(Math.max(0, timeLeft)) + 's</b>';
        if (s !== lastHud) { lastHud = s; api.hud(s); }
      }

      function nextPuzzle() {
        minMoves = Math.min(18, 4 + solved * 2);
        cars = generate(minMoves);
        redIndex = cars.findIndex(c => c.red);
        selected = null;
        moves = 0;
        hud();
      }

      function reset() {
        solved = 0;
        timeLeft = 60;
        state = 'ready';
        time = 0;
        newBest = false;
        lastHud = '';
        nextPuzzle();
      }

      function winPuzzle() {
        solved++;
        timeLeft = Math.min(75, timeLeft + 25);
        api.sfx('win');
        nextPuzzle();
      }

      function cellOf(p) {
        const c = Math.floor((p.x - BX) / CELL);
        const r = Math.floor((p.y - BY) / CELL);
        if (r < 0 || r >= N || c < 0 || c >= N) return null;
        return { r, c };
      }

      function carAt(r, c) {
        for (let i = 0; i < cars.length; i++) {
          const car = cars[i];
          for (let k = 0; k < car.len; k++) {
            const rr = car.dir === 'v' ? car.pos + k : car.line;
            const cc = car.dir === 'h' ? car.pos + k : car.line;
            if (rr === r && cc === c) return i;
          }
        }
        return -1;
      }

      api.pointer(view, {
        down: p => {
          if (state === 'ready') { state = 'playing'; return; }
          if (state === 'over') { reset(); return; }
          const cell = cellOf(p);
          if (!cell) return;
          const i = carAt(cell.r, cell.c);
          if (i >= 0) selected = { i, start: p, startPos: cars[i].pos };
        },
        move: p => {
          if (!selected || state !== 'playing') return;
          const car = cars[selected.i];
          const delta = car.dir === 'h' ? (p.x - selected.start.x) / CELL : (p.y - selected.start.y) / CELL;
          let want = A.clamp(Math.round(selected.startPos + delta), 0, N - car.len);
          let guard = 0;
          while (car.pos !== want && guard++ < 8) {
            const step = want > car.pos ? 1 : -1;
            if (!canPlaceAt(cars, selected.i, car.pos + step)) break;
            car.pos += step;
            api.sfx('move');
            moves++;
            hud();
            if (cars[redIndex].pos + cars[redIndex].len >= N) { winPuzzle(); return; }
          }
        },
        up: () => { selected = null; }
      });

      reset();

      api.loop(dt => {
        time += dt;
        if (state === 'playing') {
          timeLeft -= dt;
          hud();
          if (timeLeft <= 0) {
            timeLeft = 0;
            state = 'over';
            api.sfx('lose');
            newBest = api.submit(solved);
          }
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#140d1c');
        bg.addColorStop(1, '#07050c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // timer
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        A.roundRect(ctx, BX, 28, N * CELL, 8, 4); ctx.fill();
        ctx.fillStyle = timeLeft > 15 ? '#fb7185' : '#fbbf24';
        if (timeLeft > 0) {
          A.roundRect(ctx, BX, 28, N * CELL * (timeLeft / 75), 8, 4);
          ctx.fill();
        }

        // board
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        A.roundRect(ctx, BX - 10, BY - 10, N * CELL + 20, N * CELL + 20, 20);
        ctx.fill();
        ctx.strokeStyle = 'rgba(251,113,133,0.22)';
        ctx.lineWidth = 1.5;
        A.roundRect(ctx, BX - 10, BY - 10, N * CELL + 20, N * CELL + 20, 20);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        for (let i = 1; i < N; i++) {
          ctx.beginPath(); ctx.moveTo(BX + i * CELL, BY); ctx.lineTo(BX + i * CELL, BY + N * CELL); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(BX, BY + i * CELL); ctx.lineTo(BX + N * CELL, BY + i * CELL); ctx.stroke();
        }

        // exit
        ctx.save();
        ctx.shadowColor = '#fb7185';
        ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(251,113,133,0.85)';
        ctx.beginPath();
        ctx.moveTo(BX + N * CELL + 2, BY + 2 * CELL + 8);
        ctx.lineTo(BX + N * CELL + 22, BY + 2 * CELL + CELL / 2);
        ctx.lineTo(BX + N * CELL + 2, BY + 2 * CELL + CELL - 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        for (let i = 0; i < cars.length; i++) {
          const car = cars[i];
          const x = BX + (car.dir === 'h' ? car.pos : car.line) * CELL;
          const y = BY + (car.dir === 'v' ? car.pos : car.line) * CELL;
          const w = car.dir === 'h' ? car.len * CELL : CELL;
          const h = car.dir === 'v' ? car.len * CELL : CELL;
          const pad = 4;
          const isSel = selected && selected.i === i;
          ctx.save();
          ctx.shadowColor = car.red ? 'rgba(239,68,68,0.8)' : 'rgba(0,0,0,0.4)';
          ctx.shadowBlur = car.red ? 16 : 6;
          const g = ctx.createLinearGradient(x, y, x, y + h);
          g.addColorStop(0, car.color);
          g.addColorStop(1, 'rgba(0,0,0,0.42)');
          ctx.fillStyle = g;
          A.roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 10);
          ctx.fill();
          ctx.restore();

          // windows
          ctx.fillStyle = 'rgba(5,10,18,0.55)';
          if (car.dir === 'h') {
            A.roundRect(ctx, x + CELL * 0.7, y + 13, CELL * (car.len - 1.4), h - 26, 5);
            ctx.fill();
          } else {
            A.roundRect(ctx, x + 13, y + CELL * 0.7, w - 26, CELL * (car.len - 1.4), 5);
            ctx.fill();
          }

          if (isSel) {
            ctx.strokeStyle = 'rgba(255,255,255,0.9)';
            ctx.lineWidth = 2.5;
            A.roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 10);
            ctx.stroke();
          }
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(139,147,173,0.6)';
        ctx.font = '600 12px "Segoe UI", sans-serif';
        ctx.fillText('Drag a car along its lane. Get the red car to the exit.', W / 2, H - 24);
        ctx.textAlign = 'left';

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,3,10,0.66)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fda4af';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('TRAFFIC JAM', W / 2, H / 2 - 44);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Drag cars to clear the red car’s path to the exit.', W / 2, H / 2 - 4);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('Every puzzle is freshly generated and solvable.', W / 2, H / 2 + 22);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to hit the road', W / 2, H / 2 + 58);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,3,10,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('GRIDLOCK', W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 26px "Segoe UI", sans-serif';
          ctx.fillText(solved + ' puzzles solved', W / 2, H / 2 + 12);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 42);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to drive again', W / 2, H / 2 + 78);
          ctx.textAlign = 'left';
        }
      });
    }
  });

  /* ============================================================
     PIPE DREAM
     ============================================================ */
  A.register({
    id: 'pipe-dream',
    name: 'Pipe Dream',
    emoji: '🔧',
    cat: 'Puzzle',
    blurb: 'Rotate the pipes. Connect the flow. Do not leak.',
    glow: '#38bdf8',
    fmtBest: v => v + ' grids',
    mount(root, api) {
      const W = 480, H = 520, BY = 64;
      let CELL = 64, BX = 48;
      const view = api.canvas(W, H);
      const ctx = view.ctx;

      let N, S, T, grid, startR, endR, solved, timeLeft, state, time, newBest, flashT, connectedSet;

      function generate() {
        N = Math.min(8, 6 + Math.floor(solved / 3));
        CELL = Math.floor(400 / N);
        BX = (W - N * CELL) / 2;
        S = A.randInt(1, N - 2);
        T = A.randInt(1, N - 2);
        const visited = new Set();
        const path = [];
        const target = { r: T, c: N - 1 };
        function dfs(r, c) {
          const key = r + ',' + c;
          visited.add(key);
          path.push({ r, c });
          if (r === target.r && c === target.c) return true;
          for (const [dr, dc] of A.shuffle([[0, 1], [1, 0], [-1, 0], [0, -1]])) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr >= N || nc < 0 || nc >= N || visited.has(nr + ',' + nc)) continue;
            if (dfs(nr, nc)) return true;
          }
          path.pop();
          return false;
        }
        dfs(S, 0);

        grid = Array.from({ length: N }, () => Array.from({ length: N }, () => ({ mask: 0 })));
        for (let i = 0; i < path.length; i++) {
          const { r, c } = path[i];
          let mask = 0;
          if (i > 0) {
            const prev = path[i - 1];
            if (prev.r < r) mask |= 1;
            else if (prev.c > c) mask |= 2;
            else if (prev.r > r) mask |= 4;
            else mask |= 8;
          }
          if (i < path.length - 1) {
            const next = path[i + 1];
            if (next.r < r) mask |= 1;
            else if (next.c > c) mask |= 2;
            else if (next.r > r) mask |= 4;
            else mask |= 8;
          }
          grid[r][c].mask = mask;
        }
        grid[S][0].mask |= 8;
        grid[T][N - 1].mask |= 2;

        // decoy pieces
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          if (grid[r][c].mask) continue;
          grid[r][c].mask = (Math.random() < 0.5 ? (1 | 4) : (1 | 2));
          grid[r][c].decoy = true;
        }

        // randomize rotations
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const rot = A.randInt(0, 3);
          for (let k = 0; k < rot; k++) grid[r][c].mask = rotCW(grid[r][c].mask);
        }
        if (isConnected()) {
          const r = A.randInt(0, N - 1), c = A.randInt(0, N - 1);
          grid[r][c].mask = rotCW(grid[r][c].mask);
        }
        flashT = 0.6;
        computeConnected();
      }

      function rotCW(mask) {
        return ((mask << 1) | (mask >> 3)) & 15;
      }

      function computeConnected() {
        const seen = new Set([S + ',0']);
        const q = [{ r: S, c: 0 }];
        while (q.length) {
          const { r, c } = q.pop();
          const m = grid[r][c].mask;
          const tryGo = (dr, dc, bit, opp) => {
            if (!(m & bit)) return;
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr >= N || nc < 0 || nc >= N) return;
            if (!(grid[nr][nc].mask & opp)) return;
            const key = nr + ',' + nc;
            if (!seen.has(key)) { seen.add(key); q.push({ r: nr, c: nc }); }
          };
          tryGo(-1, 0, 1, 4);
          tryGo(0, 1, 2, 8);
          tryGo(1, 0, 4, 1);
          tryGo(0, -1, 8, 2);
        }
        connectedSet = seen;
      }

      function isConnected() {
        computeConnected();
        return (grid[S][0].mask & 8) && connectedSet.has(T + ',' + (N - 1)) && (grid[T][N - 1].mask & 2);
      }

      function hud() {
        api.hud('Solved <b class="hud-score">' + solved + '</b> · Time <b>' + Math.ceil(Math.max(0, timeLeft)) + 's</b>');
      }

      function reset() {
        solved = 0;
        timeLeft = 90;
        state = 'ready';
        time = 0;
        newBest = false;
        generate();
        hud();
      }

      function win() {
        solved++;
        timeLeft = Math.min(110, timeLeft + 20);
        api.sfx('win');
        generate();
        hud();
      }

      api.pointer(view, {
        down: p => {
          if (state === 'ready') { state = 'playing'; return; }
          if (state === 'over') { reset(); return; }
          const c = Math.floor((p.x - BX) / CELL);
          const r = Math.floor((p.y - BY) / CELL);
          if (r < 0 || r >= N || c < 0 || c >= N) return;
          grid[r][c].mask = rotCW(grid[r][c].mask);
          api.sfx('flip');
          if (isConnected()) win();
        }
      });

      reset();

      api.loop(dt => {
        time += dt;
        flashT = Math.max(0, flashT - dt);
        if (state === 'playing') {
          timeLeft -= dt;
          hud();
          if (timeLeft <= 0) {
            timeLeft = 0;
            state = 'over';
            api.sfx('lose');
            newBest = api.submit(solved);
          }
        }
        computeConnected();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a1424');
        bg.addColorStop(1, '#050810');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // timer
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        A.roundRect(ctx, BX, 28, N * CELL, 8, 4); ctx.fill();
        ctx.fillStyle = timeLeft > 20 ? '#38bdf8' : '#fb7185';
        if (timeLeft > 0) {
          A.roundRect(ctx, BX, 28, N * CELL * (timeLeft / 110), 8, 4);
          ctx.fill();
        }

        // board
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        A.roundRect(ctx, BX - 8, BY - 8, N * CELL + 16, N * CELL + 16, 16);
        ctx.fill();

        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const x = BX + c * CELL, y = BY + r * CELL;
            ctx.fillStyle = 'rgba(255,255,255,0.035)';
            A.roundRect(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 8);
            ctx.fill();

            const mask = grid[r][c].mask;
            const cx = x + CELL / 2, cy = y + CELL / 2;
            const inFlow = connectedSet.has(r + ',' + c);
            const color = inFlow ? '#22d3ee' : 'rgba(148,163,184,0.55)';
            ctx.save();
            if (inFlow) { ctx.shadowColor = 'rgba(34,211,238,0.7)'; ctx.shadowBlur = 12; }
            ctx.strokeStyle = color;
            ctx.lineWidth = 11;
            ctx.lineCap = 'round';
            ctx.beginPath();
            if (mask & 1) { ctx.moveTo(cx, cy); ctx.lineTo(cx, y + 4); }
            if (mask & 2) { ctx.moveTo(cx, cy); ctx.lineTo(x + CELL - 4, cy); }
            if (mask & 4) { ctx.moveTo(cx, cy); ctx.lineTo(cx, y + CELL - 4); }
            if (mask & 8) { ctx.moveTo(cx, cy); ctx.lineTo(x + 4, cy); }
            ctx.stroke();
            ctx.restore();

            // joint
            ctx.fillStyle = inFlow ? '#a5f3fc' : 'rgba(203,213,225,0.6)';
            ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
          }
        }

        // source and sink
        const sy = BY + (S + 0.5) * CELL;
        ctx.save();
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.moveTo(BX - 26, sy - 12); ctx.lineTo(BX - 6, sy); ctx.lineTo(BX - 26, sy + 12); ctx.closePath(); ctx.fill();
        ctx.restore();
        const ty = BY + (T + 0.5) * CELL;
        ctx.save();
        ctx.shadowColor = '#f472b6';
        ctx.shadowBlur = 16;
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 4;
        ctx.strokeRect(BX + N * CELL + 6, ty - 14, 18, 28);
        ctx.restore();

        if (flashT > 0) {
          ctx.fillStyle = 'rgba(34,211,238,' + flashT * 0.18 + ')';
          ctx.fillRect(0, 0, W, H);
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,6,12,0.66)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#7dd3fc';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('PIPE DREAM', W / 2, H / 2 - 44);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Rotate pipes until the flow reaches the drain.', W / 2, H / 2 - 4);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('Click a tile to spin it. 90 seconds.', W / 2, H / 2 + 22);
          ctx.fillStyle = '#38bdf8';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to start plumbing', W / 2, H / 2 + 58);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,6,12,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('DRY DOCK', W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 26px "Segoe UI", sans-serif';
          ctx.fillText(solved + ' grids connected', W / 2, H / 2 + 12);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 42);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to lay pipe again', W / 2, H / 2 + 78);
          ctx.textAlign = 'left';
        }
      });
    }
  });
})();
