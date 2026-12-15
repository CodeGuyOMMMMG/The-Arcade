/* NEON ARCADE — puzzle games */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     2048
     ============================================================ */
  A.register({
    id: '2048',
    name: '2048',
    emoji: '🔢',
    cat: 'Puzzle',
    blurb: 'Slide, merge, double. Reach 2048.',
    glow: '#fbbf24',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 460, PAD = 18, GAP = 12, CELL = (W - PAD * 2 - GAP * 3) / 4;
      const view = api.canvas(W, W);
      const ctx = view.ctx;
      const keys = api.keys();

      const COLORS = {
        2: '#2f3450', 4: '#3b4168', 8: '#f59e0b', 16: '#f97316', 32: '#ef4444',
        64: '#dc2626', 128: '#eab308', 256: '#facc15', 512: '#a3e635',
        1024: '#34d399', 2048: '#22d3ee', 4096: '#8b5cf6', 8192: '#f472b6'
      };

      let grid, score, state, pops, wonShown, newBest, swipeStart;

      function hud() {
        api.hud('Score <b class="hud-score">' + score + '</b> · Highest tile <b>' + Math.max(...grid.flat()) + '</b>');
      }

      function reset() {
        grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
        score = 0;
        state = 'playing';
        pops = {};
        wonShown = false;
        newBest = false;
        swipeStart = null;
        addRandom();
        addRandom();
        hud();
      }

      function addRandom() {
        const empty = [];
        for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!grid[r][c]) empty.push([r, c]);
        if (!empty.length) return;
        const [r, c] = A.pick(empty);
        grid[r][c] = Math.random() < 0.9 ? 2 : 4;
        pops[r + ',' + c] = 1;
      }

      function slideLine(line) {
        const vals = line.filter(v => v);
        const out = [];
        let gained = 0;
        for (let i = 0; i < vals.length; i++) {
          if (vals[i] === vals[i + 1]) {
            out.push(vals[i] * 2);
            gained += vals[i] * 2;
            i++;
          } else out.push(vals[i]);
        }
        while (out.length < 4) out.push(0);
        return { out, gained };
      }

      function canMove() {
        for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
          if (!grid[r][c]) return true;
          if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
          if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
        }
        return false;
      }

      function move(dir) {
        if (state !== 'playing') return;
        const before = grid.map(row => row.slice());
        let gained = 0;
        if (dir === 'left' || dir === 'right') {
          for (let r = 0; r < 4; r++) {
            let line = grid[r].slice();
            if (dir === 'right') line.reverse();
            const res = slideLine(line);
            let out = res.out;
            if (dir === 'right') out.reverse();
            grid[r] = out;
            gained += res.gained;
          }
        } else {
          for (let c = 0; c < 4; c++) {
            let line = [grid[0][c], grid[1][c], grid[2][c], grid[3][c]];
            if (dir === 'down') line.reverse();
            const res = slideLine(line);
            let out = res.out;
            if (dir === 'down') out.reverse();
            for (let r = 0; r < 4; r++) grid[r][c] = out[r];
            gained += res.gained;
          }
        }
        const moved = grid.some((row, r) => row.some((v, c) => v !== before[r][c]));
        if (!moved) { api.sfx('move'); return; }
        score += gained;
        if (gained) api.sfx('match'); else api.sfx('move');
        addRandom();
        hud();
        if (!wonShown && grid.flat().includes(2048)) {
          state = 'won';
          api.sfx('win');
        } else if (!canMove()) {
          state = 'over';
          api.sfx('lose');
          newBest = api.submit(score);
        }
      }

      api.pointer(view, {
        down: p => { swipeStart = p; },
        up: p => {
          if (state === 'won') { state = 'playing'; wonShown = true; return; }
          if (state === 'over') { reset(); return; }
          if (!swipeStart) return;
          const dx = p.x - swipeStart.x, dy = p.y - swipeStart.y;
          swipeStart = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
        }
      });

      reset();

      api.loop(dt => {
        const map = [
          ['ArrowLeft', 'KeyA', 'left'], ['ArrowRight', 'KeyD', 'right'],
          ['ArrowUp', 'KeyW', 'up'], ['ArrowDown', 'KeyS', 'down']
        ];
        for (const [k1, k2, dir] of map) {
          if (keys.hit(k1) || keys.hit(k2)) {
            if (state === 'won') { state = 'playing'; wonShown = true; }
            else if (state === 'over') reset();
            else move(dir);
          }
        }
        if ((state === 'won' || state === 'over') && (keys.hit('Space') || keys.hit('Enter'))) {
          if (state === 'won') { state = 'playing'; wonShown = true; }
          else reset();
        }

        for (const k in pops) pops[k] = Math.max(0, pops[k] - dt * 4);

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, W);
        bg.addColorStop(0, '#101425');
        bg.addColorStop(1, '#080a14');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, W);

        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        A.roundRect(ctx, PAD - 8, PAD - 8, W - (PAD - 8) * 2, W - (PAD - 8) * 2, 20);
        ctx.fill();

        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const x = PAD + c * (CELL + GAP);
            const y = PAD + r * (CELL + GAP);
            ctx.fillStyle = 'rgba(255,255,255,0.045)';
            A.roundRect(ctx, x, y, CELL, CELL, 10);
            ctx.fill();

            const v = grid[r][c];
            if (!v) continue;
            const pop = pops[r + ',' + c] || 0;
            const scale = 1 + pop * 0.14;
            const cx = x + CELL / 2, cy = y + CELL / 2;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(scale, scale);
            ctx.translate(-cx, -cy);
            const color = COLORS[v] || '#a855f7';
            ctx.save();
            ctx.shadowColor = color;
            ctx.shadowBlur = v >= 128 ? 18 : 6;
            const tg = ctx.createLinearGradient(x, y, x, y + CELL);
            tg.addColorStop(0, color);
            tg.addColorStop(1, 'rgba(0,0,0,0.35)');
            ctx.fillStyle = tg;
            A.roundRect(ctx, x, y, CELL, CELL, 10);
            ctx.fill();
            ctx.restore();
            ctx.fillStyle = v >= 128 ? '#fff8e1' : '#e8ecff';
            const digits = String(v).length;
            const size = digits <= 2 ? 30 : digits === 3 ? 26 : digits === 4 ? 22 : 18;
            ctx.font = '900 ' + size + 'px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = 'rgba(0,0,0,0.35)';
            ctx.shadowBlur = 4;
            ctx.fillText(String(v), cx, cy + 1);
            ctx.shadowBlur = 0;
            ctx.textBaseline = 'alphabetic';
            ctx.textAlign = 'left';
            ctx.restore();
          }
        }

        if (state === 'won') {
          ctx.fillStyle = 'rgba(5,8,15,0.72)';
          ctx.fillRect(0, 0, W, W);
          ctx.textAlign = 'center';
          const g = ctx.createLinearGradient(100, 0, 360, 0);
          g.addColorStop(0, '#22d3ee');
          g.addColorStop(1, '#8b5cf6');
          ctx.fillStyle = g;
          ctx.font = '900 52px "Segoe UI", sans-serif';
          ctx.fillText('2048!', W / 2, W / 2 - 20);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 20px "Segoe UI", sans-serif';
          ctx.fillText('Score  ' + score, W / 2, W / 2 + 22);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to keep going', W / 2, W / 2 + 58);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,8,15,0.74)';
          ctx.fillRect(0, 0, W, W);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText('NO MOVES LEFT', W / 2, W / 2 - 20);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText('Score  ' + score, W / 2, W / 2 + 18);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, W / 2 + 46);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to play again', W / 2, W / 2 + 80);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     MINESWEEPER
     ============================================================ */
  A.register({
    id: 'minesweeper',
    name: 'Minesweeper',
    emoji: '💣',
    cat: 'Puzzle',
    blurb: 'Ten mines. Eighty-one tiles. Good luck.',
    glow: '#f87171',
    lowerIsBetter: true,
    fmtBest: v => v.toFixed(1) + 's',
    mount(root, api) {
      const COLS = 9, ROWS = 9, MINES = 11, CELL = 42, W = 440, TOP = 30;
      const PAD = (W - COLS * CELL) / 2;
      const H = TOP + ROWS * CELL + 22;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const NUM_COLORS = ['', '#60a5fa', '#4ade80', '#fb7185', '#c084fc', '#f59e0b', '#22d3ee', '#e879f9', '#cbd5e1'];
      let cells, state, startTime, revealed, flags, flagMode, time, lastHud, newBest;

      const bar = A.el('div', 'mini-bar');
      const flagBtn = A.el('button', 'btn small', '🚩 Flag mode: off');
      flagBtn.type = 'button';
      bar.appendChild(flagBtn);
      root.appendChild(bar);

      flagBtn.addEventListener('click', () => {
        flagMode = !flagMode;
        flagBtn.textContent = '🚩 Flag mode: ' + (flagMode ? 'on' : 'off');
        flagBtn.classList.toggle('primary', flagMode);
        api.sfx('click');
      });

      function hud() {
        const t = time.toFixed(1);
        const s = '💣 <b>' + (MINES - flags) + '</b> · ⏱ <b>' + t + 's</b>' + (state === 'ready' ? ' · <span>tap a tile to start</span>' : '');
        if (s !== lastHud) { lastHud = s; api.hud(s); }
      }

      function reset() {
        cells = Array.from({ length: ROWS }, () =>
          Array.from({ length: COLS }, () => ({ mine: false, adj: 0, rev: false, flag: false }))
        );
        state = 'ready';
        startTime = 0;
        revealed = 0;
        flags = 0;
        flagMode = false;
        time = 0;
        lastHud = '';
        newBest = false;
        flagBtn.textContent = '🚩 Flag mode: off';
        flagBtn.classList.remove('primary');
        hud();
      }

      function placeMines(sr, sc) {
        const spots = [];
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          if (Math.abs(r - sr) <= 1 && Math.abs(c - sc) <= 1) continue;
          spots.push([r, c]);
        }
        A.shuffle(spots);
        for (let i = 0; i < MINES && i < spots.length; i++) {
          const [r, c] = spots[i];
          cells[r][c].mine = true;
        }
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          if (cells[r][c].mine) continue;
          let n = 0;
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr, cc = c + dc;
            if (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && cells[rr][cc].mine) n++;
          }
          cells[r][c].adj = n;
        }
      }

      function win() {
        state = 'won';
        time = (performance.now() - startTime) / 1000;
        const t = Math.round(time * 10) / 10;
        newBest = api.submit(t);
        api.sfx('win');
      }

      function reveal(r, c) {
        if (state !== 'playing' && state !== 'ready') return;
        if (state === 'ready') {
          placeMines(r, c);
          state = 'playing';
          startTime = performance.now();
          api.sfx('click');
        }
        const stack = [[r, c]];
        while (stack.length) {
          const [rr, cc] = stack.pop();
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) continue;
          const cell = cells[rr][cc];
          if (cell.rev || cell.flag) continue;
          cell.rev = true;
          revealed++;
          if (cell.mine) {
            state = 'lost';
            for (const row of cells) for (const x of row) if (x.mine) x.rev = true;
            api.sfx('boom');
            return;
          }
          if (cell.adj === 0) {
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
              if (dr || dc) stack.push([rr + dr, cc + dc]);
            }
          }
        }
        if (revealed === ROWS * COLS - MINES) win();
      }

      function flag(r, c) {
        if (state !== 'playing' && state !== 'ready') return;
        const cell = cells[r][c];
        if (cell.rev) return;
        cell.flag = !cell.flag;
        flags += cell.flag ? 1 : -1;
        api.sfx('flip');
      }

      api.pointer(view, {
        down: (p, e) => {
          const c = Math.floor((p.x - PAD) / CELL);
          const r = Math.floor((p.y - TOP) / CELL);
          if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
          if (state === 'won' || state === 'lost') { reset(); return; }
          if (e.button === 2 || flagMode) flag(r, c);
          else reveal(r, c);
        }
      });
      api.on(view.el, 'contextmenu', e => e.preventDefault());

      reset();

      api.loop(dt => {
        if (state === 'playing') {
          time = (performance.now() - startTime) / 1000;
          hud();
        }
        if ((state === 'won' || state === 'lost') && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#101425');
        bg.addColorStop(1, '#080a12');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const x = PAD + c * CELL, y = TOP + r * CELL;
            const cell = cells[r][c];
            if (cell.rev) {
              ctx.fillStyle = cell.mine ? 'rgba(248,113,113,0.28)' : 'rgba(255,255,255,0.055)';
              A.roundRect(ctx, x + 1, y + 1, CELL - 2, CELL - 2, 6);
              ctx.fill();
              if (cell.mine) {
                ctx.font = '20px "Segoe UI Emoji", "Segoe UI", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('💣', x + CELL / 2, y + CELL / 2 + 7);
              } else if (cell.adj) {
                ctx.fillStyle = NUM_COLORS[cell.adj];
                ctx.font = '800 20px "Segoe UI", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(String(cell.adj), x + CELL / 2, y + CELL / 2 + 7);
              }
            } else {
              const g = ctx.createLinearGradient(x, y, x, y + CELL);
              g.addColorStop(0, 'rgba(76,92,140,0.5)');
              g.addColorStop(1, 'rgba(44,54,86,0.5)');
              ctx.fillStyle = g;
              A.roundRect(ctx, x + 1.5, y + 1.5, CELL - 3, CELL - 3, 6);
              ctx.fill();
              ctx.strokeStyle = 'rgba(255,255,255,0.10)';
              ctx.lineWidth = 1;
              A.roundRect(ctx, x + 1.5, y + 1.5, CELL - 3, CELL - 3, 6);
              ctx.stroke();
              if (cell.flag) {
                ctx.font = '20px "Segoe UI Emoji", "Segoe UI", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('🚩', x + CELL / 2, y + CELL / 2 + 7);
              }
            }
            ctx.textAlign = 'left';
          }
        }

        if (state === 'won') {
          ctx.fillStyle = 'rgba(5,8,15,0.7)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#34d399';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('CLEARED!', W / 2, H / 2 - 18);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText(time.toFixed(1) + ' seconds', W / 2, H / 2 + 20);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 48);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to sweep again', W / 2, H / 2 + 82);
          ctx.textAlign = 'left';
        }

        if (state === 'lost') {
          ctx.fillStyle = 'rgba(5,8,15,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('BOOM', W / 2, H / 2 - 18);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 20px "Segoe UI", sans-serif';
          ctx.fillText('That one was a mine.', W / 2, H / 2 + 20);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to try again', W / 2, H / 2 + 56);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     SLIDE PUZZLE
     ============================================================ */
  A.register({
    id: 'sliding-puzzle',
    name: 'Slide Puzzle',
    emoji: '🧩',
    cat: 'Puzzle',
    blurb: 'Fifteen tiles, one blank, zero mercy.',
    glow: '#34d399',
    lowerIsBetter: true,
    fmtBest: v => v + ' moves',
    mount(root, api) {
      const W = 460, PAD = 22, GAP = 8, N = 4;
      const CELL = (W - PAD * 2 - GAP * (N - 1)) / N;
      const view = api.canvas(W, W);
      const ctx = view.ctx;
      const keys = api.keys();

      let board, blank, moves, state, startTime, elapsed, lastHud, newBest;

      function neighbors(idx) {
        const r = Math.floor(idx / N), c = idx % N;
        const out = [];
        if (r > 0) out.push(idx - N);
        if (r < N - 1) out.push(idx + N);
        if (c > 0) out.push(idx - 1);
        if (c < N - 1) out.push(idx + 1);
        return out;
      }

      function solved() {
        for (let i = 0; i < N * N - 1; i++) if (board[i] !== i + 1) return false;
        return board[N * N - 1] === 0;
      }

      function hud() {
        const s = 'Moves <b class="hud-score">' + moves + '</b> · Time <b>' + elapsed.toFixed(1) + 's</b>';
        if (s !== lastHud) { lastHud = s; api.hud(s); }
      }

      function reset() {
        board = [];
        for (let i = 1; i < N * N; i++) board.push(i);
        board.push(0);
        blank = N * N - 1;
        let last = -1;
        for (let i = 0; i < 260; i++) {
          const opts = neighbors(blank).filter(n => n !== last);
          const n = A.pick(opts);
          board[blank] = board[n];
          board[n] = 0;
          last = blank;
          blank = n;
        }
        if (solved()) reset();
        moves = 0;
        state = 'playing';
        startTime = 0;
        elapsed = 0;
        lastHud = '';
        newBest = false;
        hud();
      }

      function slide(idx) {
        if (state !== 'playing') return;
        if (!neighbors(blank).includes(idx)) {
          api.sfx('move');
          return;
        }
        board[blank] = board[idx];
        board[idx] = 0;
        blank = idx;
        moves++;
        if (!startTime) startTime = performance.now();
        api.sfx('flip');
        if (solved()) {
          state = 'won';
          elapsed = startTime ? (performance.now() - startTime) / 1000 : 0;
          newBest = api.submit(moves);
          api.sfx('win');
        }
        hud();
      }

      api.pointer(view, {
        down: p => {
          if (state === 'won') { reset(); return; }
          const c = Math.floor((p.x - PAD) / (CELL + GAP));
          const r = Math.floor((p.y - PAD) / (CELL + GAP));
          if (r < 0 || r >= N || c < 0 || c >= N) return;
          slide(r * N + c);
        }
      });

      reset();

      api.loop(dt => {
        if (state === 'playing' && startTime) {
          elapsed = (performance.now() - startTime) / 1000;
          hud();
        }
        if (state === 'won' && (keys.hit('Space') || keys.hit('Enter'))) reset();
        const ar = [
          ['ArrowLeft', -1], ['ArrowRight', 1]
        ];
        for (const [code, dc] of ar) {
          if (keys.hit(code)) {
            const c = blank % N;
            const nc = c + dc;
            if (nc >= 0 && nc < N) slide(blank + dc);
          }
        }
        if (keys.hit('ArrowUp') && blank >= N) slide(blank - N);
        if (keys.hit('ArrowDown') && blank < N * (N - 1)) slide(blank + N);

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, W);
        bg.addColorStop(0, '#0f1524');
        bg.addColorStop(1, '#070a12');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, W);

        for (let i = 0; i < N * N; i++) {
          const r = Math.floor(i / N), c = i % N;
          const x = PAD + c * (CELL + GAP);
          const y = PAD + r * (CELL + GAP);
          const v = board[i];
          if (!v) {
            ctx.fillStyle = 'rgba(255,255,255,0.03)';
            A.roundRect(ctx, x, y, CELL, CELL, 10);
            ctx.fill();
            continue;
          }
          const hue = 150 + v * 7;
          const g = ctx.createLinearGradient(x, y, x, y + CELL);
          g.addColorStop(0, 'hsl(' + hue + ' 62% 52%)');
          g.addColorStop(1, 'hsl(' + (hue + 18) + ' 55% 32%)');
          ctx.save();
          ctx.shadowColor = 'hsla(' + hue + ', 70%, 55%, 0.35)';
          ctx.shadowBlur = 10;
          ctx.fillStyle = g;
          A.roundRect(ctx, x, y, CELL, CELL, 10);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          A.roundRect(ctx, x + 4, y + 4, CELL - 8, 3, 2);
          ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.font = '800 ' + (CELL * 0.34) + 'px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(0,0,0,0.35)';
          ctx.shadowBlur = 4;
          ctx.fillText(String(v), x + CELL / 2, y + CELL / 2 + 1);
          ctx.shadowBlur = 0;
          ctx.textBaseline = 'alphabetic';
          ctx.textAlign = 'left';
        }

        if (state === 'won') {
          ctx.fillStyle = 'rgba(5,8,15,0.72)';
          ctx.fillRect(0, 0, W, W);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#34d399';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText('SOLVED!', W / 2, W / 2 - 24);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText(moves + ' moves · ' + elapsed.toFixed(1) + 's', W / 2, W / 2 + 16);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, W / 2 + 44);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to scramble again', W / 2, W / 2 + 80);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     MEMORY MATCH
     ============================================================ */
  A.register({
    id: 'memory-match',
    name: 'Memory Match',
    emoji: '🃏',
    cat: 'Puzzle',
    blurb: 'Flip, remember, pair them all.',
    glow: '#a78bfa',
    lowerIsBetter: true,
    fmtBest: v => v + ' moves',
    mount(root, api) {
      const EMOJIS = ['🍕', '🌮', '🍩', '🍓', '🍇', '🎧', '🚀', '🐙', '🦊', '🌈'];
      const wrap = A.el('div', 'mem-wrap');
      const stats = A.el('div', 'mem-stats');
      const grid = A.el('div', 'mem-grid');
      const winEl = A.el('div', 'mem-win');
      winEl.hidden = true;
      wrap.append(stats, grid, winEl);
      root.appendChild(wrap);

      let moves, matched, flipped, lock, startTime, state, seconds;

      function paintStats() {
        stats.innerHTML = 'Moves <b>' + moves + '</b> · Pairs <b>' + matched + '/' + EMOJIS.length + '</b> · Time <b>' + seconds.toFixed(1) + 's</b>';
      }

      function build() {
        grid.innerHTML = '';
        const deck = A.shuffle(EMOJIS.concat(EMOJIS));
        deck.forEach(emo => {
          const btn = A.el('button', 'mem-card');
          btn.type = 'button';
          btn.setAttribute('aria-label', 'Hidden card');
          btn.innerHTML = '<span class="mem-inner"><span class="mem-face mem-front">✦</span><span class="mem-face mem-back">' + emo + '</span></span>';
          btn.addEventListener('click', () => flip(btn, emo));
          grid.appendChild(btn);
        });
      }

      function flip(btn, emo) {
        if (lock || btn.classList.contains('flipped') || btn.classList.contains('matched')) return;
        if (state === 'ready') {
          state = 'playing';
          startTime = performance.now();
        }
        btn.classList.add('flipped');
        api.sfx('flip');
        flipped.push({ btn, emo });
        if (flipped.length === 2) {
          moves++;
          paintStats();
          lock = true;
          const [a, b] = flipped;
          if (a.emo === b.emo) {
            api.timeout(() => {
              a.btn.classList.add('matched');
              b.btn.classList.add('matched');
              matched++;
              flipped = [];
              lock = false;
              api.sfx('match');
              paintStats();
              if (matched === EMOJIS.length) win();
            }, 360);
          } else {
            api.timeout(() => {
              a.btn.classList.remove('flipped');
              b.btn.classList.remove('flipped');
              flipped = [];
              lock = false;
              api.sfx('move');
            }, 680);
          }
        }
      }

      function win() {
        state = 'won';
        const isBest = api.submit(moves);
        api.sfx('win');
        winEl.hidden = false;
        winEl.innerHTML = '<h3>All matched!</h3><p>' + moves + ' moves · ' + seconds.toFixed(1) + 's' + (isBest ? ' · ★ new best' : '') + '</p><button class="btn primary" type="button">Play again</button>';
        winEl.querySelector('button').addEventListener('click', reset);
      }

      function reset() {
        moves = 0;
        matched = 0;
        flipped = [];
        lock = false;
        state = 'ready';
        seconds = 0;
        startTime = 0;
        winEl.hidden = true;
        build();
        paintStats();
      }

      api.interval(() => {
        if (state === 'playing' && startTime) {
          seconds = (performance.now() - startTime) / 1000;
          paintStats();
        }
      }, 120);

      reset();
    }
  });

  /* ============================================================
     LIGHTS OUT
     ============================================================ */
  A.register({
    id: 'lights-out',
    name: 'Lights Out',
    emoji: '💡',
    cat: 'Puzzle',
    blurb: 'Click the lights until everything goes dark.',
    glow: '#facc15',
    lowerIsBetter: true,
    fmtBest: v => v + ' moves',
    mount(root, api) {
      const N = 5, GAP = 8, PAD = 26, CELL = (440 - PAD * 2 - GAP * (N - 1)) / N;
      const W = 440;
      const view = api.canvas(W, W);
      const ctx = view.ctx;
      const keys = api.keys();

      let grid, moves, state, newBest, pulse;

      const bar = A.el('div', 'mini-bar');
      const shuffleBtn = A.el('button', 'btn small', '↻ New puzzle');
      shuffleBtn.type = 'button';
      bar.appendChild(shuffleBtn);
      root.appendChild(bar);
      shuffleBtn.addEventListener('click', () => { reset(); api.sfx('click'); });

      function solved() {
        return grid.every(row => row.every(v => !v));
      }

      function toggle(r, c, count) {
        for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && rr < N && cc >= 0 && cc < N) grid[rr][cc] = !grid[rr][cc];
        }
        if (count) {
          moves++;
          api.sfx('click');
          if (solved()) {
            state = 'won';
            newBest = api.submit(moves);
            api.sfx('win');
          }
          hud();
        }
      }

      function hud() {
        api.hud('Moves <b class="hud-score">' + moves + '</b> · Lights on <b>' + grid.flat().filter(Boolean).length + '</b>');
      }

      function reset() {
        grid = Array.from({ length: N }, () => Array(N).fill(false));
        const n = A.randInt(11, 15);
        for (let i = 0; i < n; i++) toggle(A.randInt(0, N - 1), A.randInt(0, N - 1), false);
        if (solved()) toggle(0, 0, false);
        moves = 0;
        state = 'playing';
        newBest = false;
        pulse = 0;
        hud();
      }

      api.pointer(view, {
        down: p => {
          if (state === 'won') { reset(); return; }
          const c = Math.floor((p.x - PAD) / (CELL + GAP));
          const r = Math.floor((p.y - PAD) / (CELL + GAP));
          if (r < 0 || r >= N || c < 0 || c >= N) return;
          toggle(r, c, true);
        }
      });

      reset();

      api.loop(dt => {
        pulse += dt;
        if (state === 'won' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, W);
        bg.addColorStop(0, '#12101f');
        bg.addColorStop(1, '#07060d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, W);

        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const x = PAD + c * (CELL + GAP);
            const y = PAD + r * (CELL + GAP);
            if (grid[r][c]) {
              const wob = 1 + Math.sin(pulse * 4 + r * 0.8 + c * 1.1) * 0.03;
              ctx.save();
              ctx.shadowColor = 'rgba(250,204,21,0.8)';
              ctx.shadowBlur = 22;
              const g = ctx.createRadialGradient(x + CELL / 2, y + CELL / 2, 2, x + CELL / 2, y + CELL / 2, CELL * 0.7);
              g.addColorStop(0, '#fffbeb');
              g.addColorStop(0.45, '#fde047');
              g.addColorStop(1, '#f59e0b');
              ctx.fillStyle = g;
              ctx.translate(x + CELL / 2, y + CELL / 2);
              ctx.scale(wob, wob);
              A.roundRect(ctx, -CELL / 2 + 2, -CELL / 2 + 2, CELL - 4, CELL - 4, 14);
              ctx.fill();
              ctx.restore();
            } else {
              const g = ctx.createLinearGradient(x, y, x, y + CELL);
              g.addColorStop(0, 'rgba(255,255,255,0.07)');
              g.addColorStop(1, 'rgba(255,255,255,0.025)');
              ctx.fillStyle = g;
              A.roundRect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 14);
              ctx.fill();
              ctx.strokeStyle = 'rgba(255,255,255,0.08)';
              ctx.lineWidth = 1;
              A.roundRect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 14);
              ctx.stroke();
            }
          }
        }

        if (state === 'won') {
          ctx.fillStyle = 'rgba(5,4,10,0.7)';
          ctx.fillRect(0, 0, W, W);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fde047';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('ALL DARK', W / 2, W / 2 - 20);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText(moves + ' moves', W / 2, W / 2 + 20);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, W / 2 + 48);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to play another', W / 2, W / 2 + 84);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     WORD SCRAMBLE
     ============================================================ */
  A.register({
    id: 'word-scramble',
    name: 'Word Scramble',
    emoji: '🔤',
    cat: 'Puzzle',
    blurb: 'Unscramble the letters before the clock runs out.',
    glow: '#f472b6',
    fmtBest: v => v + ' words',
    mount(root, api) {
      const WORDS = [
        ['pizza', 'FOOD'], ['taco', 'FOOD'], ['banana', 'FOOD'], ['cookie', 'FOOD'],
        ['sandwich', 'FOOD'], ['chocolate', 'FOOD'], ['waffle', 'FOOD'], ['lemonade', 'FOOD'],
        ['guitar', 'MUSIC'], ['piano', 'MUSIC'], ['violin', 'MUSIC'], ['drums', 'MUSIC'],
        ['rocket', 'SPACE'], ['planet', 'SPACE'], ['galaxy', 'SPACE'], ['comet', 'SPACE'], ['telescope', 'SPACE'],
        ['castle', 'PLACES'], ['island', 'NATURE'], ['rainbow', 'NATURE'], ['volcano', 'NATURE'], ['mountain', 'NATURE'],
        ['wizard', 'FANTASY'], ['dragon', 'FANTASY'], ['potion', 'FANTASY'],
        ['soccer', 'SPORTS'], ['tennis', 'SPORTS'], ['skateboard', 'SPORTS'],
        ['pirate', 'RANDOM'], ['treasure', 'RANDOM'], ['zombie', 'RANDOM'],
        ['python', 'CODE'], ['keyboard', 'CODE'], ['monitor', 'CODE'],
        ['dolphin', 'ANIMAL'], ['penguin', 'ANIMAL'], ['giraffe', 'ANIMAL'], ['turtle', 'ANIMAL'],
        ['elephant', 'ANIMAL'], ['butterfly', 'ANIMAL'], ['kangaroo', 'ANIMAL'], ['chameleon', 'ANIMAL']
      ];
      const DURATION = 60;

      const wrap = A.el('div', 'ws-wrap');
      const stats = A.el('div', 'ws-stats', '<span>Time <b class="ws-time">60.0</b>s</span><span>Solved <b class="ws-count">0</b></span><span class="ws-hint"></span>');
      const wordEl = A.el('div', 'ws-word');
      const bar = A.el('div', 'ws-bar', '<i></i>');
      const input = document.createElement('input');
      input.className = 'ws-input';
      input.type = 'text';
      input.placeholder = 'Type the word…';
      input.autocomplete = 'off';
      input.autocapitalize = 'off';
      input.spellcheck = false;
      input.setAttribute('aria-label', 'Unscramble the word');
      const skipBtn = A.el('button', 'btn small', 'Skip word · -3s');
      skipBtn.type = 'button';
      const result = A.el('div', 'ws-result');
      wrap.append(stats, wordEl, bar, input, skipBtn, result);
      root.appendChild(wrap);

      const timeEl = stats.querySelector('.ws-time');
      const countEl = stats.querySelector('.ws-count');
      const hintEl = stats.querySelector('.ws-hint');
      const barFill = bar.querySelector('i');

      let queue = [], wordObj, solved, state, startTime;

      function hud() {
        api.hud('Solved <b class="hud-score">' + solved + '</b> · Time <b>' + Math.ceil(Math.max(0, DURATION - elapsed())) + 's</b>');
      }

      function elapsed() {
        return startTime ? Math.min(DURATION, (performance.now() - startTime) / 1000) : 0;
      }

      function scramble(w) {
        const arr = w.split('');
        let out = w;
        let guard = 0;
        while (out === w && guard++ < 40) out = A.shuffle(arr.slice()).join('');
        return out;
      }

      function nextWord() {
        if (!queue.length) queue = A.shuffle(WORDS.slice());
        wordObj = queue.pop();
        wordEl.textContent = scramble(wordObj[0]).toUpperCase().split('').join(' ');
        hintEl.textContent = 'HINT · ' + wordObj[1];
        input.value = '';
        input.classList.remove('bad');
      }

      function end() {
        state = 'done';
        input.disabled = true;
        skipBtn.disabled = true;
        const isBest = api.submit(solved);
        result.innerHTML = '<div class="ws-final"><div class="big">' + solved + ' words</div><p>' + (isBest ? '★ NEW BEST ★' : 'Time!') + '</p><button class="btn primary" type="button">Go again</button></div>';
        result.querySelector('button').addEventListener('click', restart);
        api.sfx('win');
      }

      function restart() {
        solved = 0;
        state = 'ready';
        startTime = 0;
        input.disabled = false;
        skipBtn.disabled = false;
        input.value = '';
        result.innerHTML = '';
        countEl.textContent = '0';
        timeEl.textContent = '60.0';
        barFill.style.width = '100%';
        queue = [];
        nextWord();
        input.focus();
        hud();
      }

      function check() {
        if (state === 'done') return;
        if (state === 'ready' && input.value.length) {
          state = 'playing';
          startTime = performance.now();
        }
        if (state !== 'playing') return;
        const v = input.value.toLowerCase().trim();
        if (v === wordObj[0]) {
          solved++;
          countEl.textContent = solved;
          api.sfx('match');
          nextWord();
          hud();
        } else if (wordObj[0].startsWith(v)) {
          input.classList.remove('bad');
        } else {
          input.classList.add('bad');
        }
      }

      input.addEventListener('input', check);
      skipBtn.addEventListener('click', () => {
        if (state === 'ready') { state = 'playing'; startTime = performance.now(); }
        if (state !== 'playing') return;
        startTime -= 3000;
        api.sfx('move');
        nextWord();
      });

      api.interval(() => {
        if (state !== 'playing') return;
        const left = Math.max(0, DURATION - elapsed());
        timeEl.textContent = left.toFixed(1);
        barFill.style.width = (left / DURATION * 100) + '%';
        hud();
        if (left <= 0) end();
      }, 100);

      solved = 0;
      state = 'ready';
      startTime = 0;
      restart();
    }
  });

  /* ============================================================
     MAZE ESCAPE
     ============================================================ */
  A.register({
    id: 'maze-escape',
    name: 'Maze Escape',
    emoji: '🌀',
    cat: 'Puzzle',
    blurb: 'Find the exit before the clock finds you.',
    glow: '#22d3ee',
    fmtBest: v => v + ' mazes',
    mount(root, api) {
      const W = 440, H = 440, BX = 20, BY = 24, BS = 400;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let n, maze, pr, pc, cleared, timeLeft, maxTime, state, time, newBest, repeatT, heldDir, px, py, lastHud;

      function hud() {
        const s = 'Maze <b class="hud-score">' + (cleared + 1) + '</b> · Time <b>' + Math.ceil(Math.max(0, timeLeft)) + 's</b>';
        if (s !== lastHud) { lastHud = s; api.hud(s); }
      }

      function genMaze(size) {
        const cells = Array.from({ length: size }, () =>
          Array.from({ length: size }, () => ({ visited: false, walls: [true, true, true, true] })) // top, right, bottom, left
        );
        const stack = [[0, 0]];
        cells[0][0].visited = true;
        while (stack.length) {
          const [r, c] = stack[stack.length - 1];
          const nbrs = [];
          if (r > 0 && !cells[r - 1][c].visited) nbrs.push([r - 1, c, 0, 2]);
          if (c < size - 1 && !cells[r][c + 1].visited) nbrs.push([r, c + 1, 1, 3]);
          if (r < size - 1 && !cells[r + 1][c].visited) nbrs.push([r + 1, c, 2, 0]);
          if (c > 0 && !cells[r][c - 1].visited) nbrs.push([r, c - 1, 3, 1]);
          if (!nbrs.length) { stack.pop(); continue; }
          const [nr, nc, wa, wb] = A.pick(nbrs);
          cells[r][c].walls[wa] = false;
          cells[nr][nc].walls[wb] = false;
          cells[nr][nc].visited = true;
          stack.push([nr, nc]);
        }
        return cells;
      }

      function startMaze() {
        n = Math.min(15, 8 + Math.floor(cleared / 2));
        maze = genMaze(n);
        pr = 0;
        pc = 0;
        const cell = BS / n;
        px = BX + cell / 2;
        py = BY + cell / 2;
        maxTime = Math.min(50, 28 + n * 2);
        timeLeft = maxTime;
        heldDir = null;
        repeatT = 0;
        lastHud = '';
        hud();
      }

      function reset() {
        cleared = 0;
        state = 'ready';
        time = 0;
        newBest = false;
        startMaze();
      }

      function solve() {
        cleared++;
        api.sfx('win');
        startMaze();
        if (state === 'ready') state = 'playing';
      }

      function move(dr, dc) {
        if (state === 'ready') state = 'playing';
        if (state !== 'playing') return;
        const cell = maze[pr][pc];
        if (dr === -1 && cell.walls[0]) return;
        if (dc === 1 && cell.walls[1]) return;
        if (dr === 1 && cell.walls[2]) return;
        if (dc === -1 && cell.walls[3]) return;
        pr += dr;
        pc += dc;
        api.sfx('move');
        if (pr === n - 1 && pc === n - 1) solve();
      }

      api.controls(keys, [
        { label: '▲', code: 'ArrowUp', aria: 'Move up' },
        { label: '◀', code: 'ArrowLeft', aria: 'Move left' },
        { label: '▼', code: 'ArrowDown', aria: 'Move down' },
        { label: '▶', code: 'ArrowRight', aria: 'Move right' }
      ]);
      api.pointer(view, {
        down: p => {
          if (state === 'over') { reset(); return; }
          if (state === 'ready') state = 'playing';
          view._sx = p;
        },
        up: p => {
          const s = view._sx;
          view._sx = null;
          if (!s) return;
          const dx = p.x - s.x, dy = p.y - s.y;
          if (Math.hypot(dx, dy) < 18) return;
          if (Math.abs(dx) > Math.abs(dy)) move(0, Math.sign(dx));
          else move(Math.sign(dy), 0);
        }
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
            newBest = api.submit(cleared);
          }
        }
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        const up = keys.down('ArrowUp') || keys.down('KeyW');
        const down = keys.down('ArrowDown') || keys.down('KeyS');
        const left = keys.down('ArrowLeft') || keys.down('KeyA');
        const right = keys.down('ArrowRight') || keys.down('KeyD');
        let d = null;
        if (up && !down) d = [-1, 0];
        else if (down && !up) d = [1, 0];
        else if (left && !right) d = [0, -1];
        else if (right && !left) d = [0, 1];

        if (d) {
          const key = d.join(',');
          if (heldDir !== key) {
            move(d[0], d[1]);
            heldDir = key;
            repeatT = 0.16;
          } else {
            repeatT -= dt;
            if (repeatT <= 0) { move(d[0], d[1]); repeatT = 0.1; }
          }
        } else heldDir = null;

        const cell = BS / n;
        const tx = BX + (pc + 0.5) * cell;
        const ty = BY + (pr + 0.5) * cell;
        px += (tx - px) * Math.min(1, dt * 14);
        py += (ty - py) * Math.min(1, dt * 14);

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0b1020');
        bg.addColorStop(1, '#06080f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // timer
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        A.roundRect(ctx, BX, 9, BS, 6, 3);
        ctx.fill();
        if (state === 'playing') {
          const f = Math.max(0, timeLeft / maxTime);
          ctx.fillStyle = f > 0.3 ? '#22d3ee' : '#fb7185';
          A.roundRect(ctx, BX, 9, BS * f, 6, 3);
          ctx.fill();
        }

        // maze walls
        ctx.save();
        ctx.strokeStyle = 'rgba(34,211,238,0.55)';
        ctx.lineWidth = Math.max(2, 3 - n * 0.05);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            const x = BX + c * cell, y = BY + r * cell;
            const wl = maze[r][c].walls;
            if (wl[0]) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
            if (wl[3]) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
            if (r === n - 1 && wl[2]) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
            if (c === n - 1 && wl[1]) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
          }
        }
        ctx.stroke();
        ctx.restore();

        // start & goal
        ctx.fillStyle = 'rgba(74,222,128,0.35)';
        ctx.beginPath(); ctx.arc(BX + cell / 2, BY + cell / 2, cell * 0.18, 0, Math.PI * 2); ctx.fill();
        const gx = BX + (n - 0.5) * cell, gy = BY + (n - 0.5) * cell;
        const pulse = 1 + Math.sin(time * 5) * 0.15;
        ctx.save();
        ctx.shadowColor = 'rgba(244,114,182,0.9)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#f472b6';
        ctx.beginPath(); ctx.arc(gx, gy, cell * 0.24 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(gx - 2, gy - 2, cell * 0.07, 0, Math.PI * 2); ctx.fill();

        // player
        ctx.save();
        ctx.shadowColor = 'rgba(34,211,238,0.9)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.arc(px, py, Math.max(4, cell * 0.22), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath(); ctx.arc(px - 1.5, py - 1.5, Math.max(1.4, cell * 0.07), 0, Math.PI * 2); ctx.fill();

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,8,15,0.66)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#22d3ee';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('MAZE ESCAPE', W / 2, H / 2 - 38);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Find the pink exit. Beat the clock.', W / 2, H / 2 + 2);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('Arrows / WASD · swipe on mobile', W / 2, H / 2 + 32);
          ctx.fillStyle = '#f472b6';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Press an arrow to start', W / 2, H / 2 + 68);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,8,15,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('LOST', W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText(cleared + ' maze' + (cleared === 1 ? '' : 's') + ' cleared', W / 2, H / 2 + 10);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 40);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space to try again', W / 2, H / 2 + 76);
          ctx.textAlign = 'left';
        }
      });
    }
  });
})();
