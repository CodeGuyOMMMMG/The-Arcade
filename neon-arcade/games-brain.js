/* NEON ARCADE — brain games */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     MASTERMIND
     ============================================================ */
  A.register({
    id: 'mastermind',
    name: 'Mastermind',
    emoji: '🧿',
    cat: 'Brain',
    blurb: 'Crack the four-color code in ten guesses.',
    glow: '#a78bfa',
    lowerIsBetter: true,
    fmtBest: v => v + ' guesses',
    mount(root, api) {
      const W = 440, H = 600;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const COLORS = ['#f87171', '#fbbf24', '#4ade80', '#22d3ee', '#a78bfa', '#f472b6'];
      const ROWS = 10, ROW_H = 40, ROW_Y = 92;
      const undoBtn = { x: 58, y: 558, w: 146, h: 34 };
      const submitBtn = { x: 236, y: 558, w: 146, h: 34 };

      let secret, history, current, state, time, newBest;

      function hud() {
        api.hud('Attempt <b class="hud-score">' + Math.min(ROWS, history.length + 1) + '/' + ROWS + '</b> · 4 slots · 6 colors');
      }

      function reset() {
        secret = Array.from({ length: 4 }, () => A.randInt(0, COLORS.length - 1));
        history = [];
        current = [];
        state = 'playing';
        time = 0;
        newBest = false;
        hud();
      }

      function feedback(guess) {
        let black = 0, white = 0;
        const s = secret.slice(), g = guess.slice();
        for (let i = 0; i < 4; i++) {
          if (s[i] === g[i]) { black++; s[i] = -1; g[i] = -2; }
        }
        for (let i = 0; i < 4; i++) {
          if (g[i] < 0) continue;
          const j = s.indexOf(g[i]);
          if (j >= 0 && s[j] >= 0) { white++; s[j] = -1; }
        }
        return { black, white };
      }

      function submit() {
        if (state !== 'playing' || current.length !== 4) return;
        const fb = feedback(current);
        history.push({ guess: current.slice(), fb });
        current = [];
        api.sfx('drop');
        if (fb.black === 4) {
          state = 'won';
          api.sfx('win');
          newBest = api.submit(history.length);
        } else if (history.length >= ROWS) {
          state = 'lost';
          api.sfx('lose');
        }
        hud();
      }

      api.pointer(view, {
        down: p => {
          if (state !== 'playing') { reset(); return; }
          for (let i = 0; i < COLORS.length; i++) {
            const x = 64 + i * 62, y = 524;
            if (Math.hypot(p.x - x, p.y - y) <= 19) {
              if (current.length < 4) { current.push(i); api.sfx('click'); }
              return;
            }
          }
          const inRect = r => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
          if (inRect(undoBtn)) { if (current.pop() != null) api.sfx('move'); return; }
          if (inRect(submitBtn)) { submit(); return; }
          // click a filled slot to remove it
          for (let i = 0; i < current.length; i++) {
            const x = 44 + i * 42, y = ROW_Y + history.length * ROW_H + 20;
            if (Math.hypot(p.x - x, p.y - y) <= 16) { current.pop(); api.sfx('move'); return; }
          }
        }
      });

      api.onKey(e => {
        if (state !== 'playing') { if (e.code === 'Space' || e.code === 'Enter') reset(); return; }
        if (e.code === 'Backspace') { current.pop(); return; }
        if (e.code === 'Enter' || e.code === 'Space') { submit(); return; }
        const m = /^Digit([1-6])$/.exec(e.code);
        if (m && current.length < 4) current.push(Number(m[1]) - 1);
      });

      reset();

      function peg(x, y, r, color, glow) {
        ctx.save();
        if (glow) { ctx.shadowColor = color; ctx.shadowBlur = 14; }
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.25, color);
        g.addColorStop(1, 'rgba(0,0,0,0.55)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      api.loop(dt => {
        time += dt;

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#120d20');
        bg.addColorStop(1, '#07040f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // secret
        ctx.fillStyle = 'rgba(139,147,173,0.75)';
        ctx.font = '800 11px "Segoe UI", sans-serif';
        ctx.fillText('SECRET CODE', 40, 32);
        for (let i = 0; i < 4; i++) {
          if (state === 'playing') peg(44 + i * 42, 52, 14, '#2a2540');
          else peg(44 + i * 42, 52, 14, COLORS[secret[i]], true);
          if (state === 'playing') {
            ctx.fillStyle = 'rgba(255,255,255,0.2)';
            ctx.font = '900 14px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('?', 44 + i * 42, 57);
            ctx.textAlign = 'left';
          }
        }

        // rows
        for (let r = 0; r < ROWS; r++) {
          const y = ROW_Y + r * ROW_H;
          const isCurrent = r === history.length && state === 'playing';
          if (isCurrent) {
            ctx.fillStyle = 'rgba(139,92,246,0.14)';
            A.roundRect(ctx, 22, y - 6, W - 44, ROW_H - 6, 10);
            ctx.fill();
            ctx.strokeStyle = 'rgba(139,92,246,0.4)';
            ctx.lineWidth = 1;
            A.roundRect(ctx, 22, y - 6, W - 44, ROW_H - 6, 10);
            ctx.stroke();
          }
          const guess = r < history.length ? history[r].guess : isCurrent ? current : null;
          for (let i = 0; i < 4; i++) {
            const x = 44 + i * 42, cy = y + 14;
            if (guess && guess[i] != null) peg(x, cy, 14, COLORS[guess[i]], isCurrent);
            else {
              ctx.strokeStyle = 'rgba(255,255,255,0.12)';
              ctx.lineWidth = 1.5;
              ctx.beginPath(); ctx.arc(x, cy, 14, 0, Math.PI * 2); ctx.stroke();
            }
          }
          if (r < history.length) {
            const fb = history[r].fb;
            let n = 0;
            for (let k = 0; k < fb.black; k++) {
              const x = 236 + (n % 2) * 20, yy = y + 5 + Math.floor(n / 2) * 18;
              ctx.fillStyle = '#0b0b12';
              ctx.beginPath(); ctx.arc(x, yy, 6, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = 'rgba(255,255,255,0.5)';
              ctx.lineWidth = 1.5;
              ctx.stroke();
              n++;
            }
            for (let k = 0; k < fb.white; k++) {
              const x = 236 + (n % 2) * 20, yy = y + 5 + Math.floor(n / 2) * 18;
              ctx.strokeStyle = 'rgba(226,232,240,0.8)';
              ctx.lineWidth = 2;
              ctx.beginPath(); ctx.arc(x, yy, 6, 0, Math.PI * 2); ctx.stroke();
              n++;
            }
            if (fb.black === 4) {
              ctx.fillStyle = '#34d399';
              ctx.font = '800 13px "Segoe UI", sans-serif';
              ctx.fillText('CRACKED', 292, y + 18);
            }
          }
        }

        // palette
        for (let i = 0; i < COLORS.length; i++) {
          peg(64 + i * 62, 524, 16, COLORS[i], false);
        }

        // buttons
        const drawBtn = (r, label, enabled) => {
          ctx.fillStyle = enabled ? 'rgba(139,92,246,0.28)' : 'rgba(255,255,255,0.05)';
          A.roundRect(ctx, r.x, r.y, r.w, r.h, 10);
          ctx.fill();
          ctx.strokeStyle = enabled ? 'rgba(167,139,250,0.5)' : 'rgba(255,255,255,0.1)';
          ctx.lineWidth = 1;
          A.roundRect(ctx, r.x, r.y, r.w, r.h, 10);
          ctx.stroke();
          ctx.fillStyle = enabled ? '#e9d5ff' : 'rgba(139,147,173,0.5)';
          ctx.font = '800 13px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(label, r.x + r.w / 2, r.y + 22);
          ctx.textAlign = 'left';
        };
        drawBtn(undoBtn, 'UNDO', current.length > 0);
        drawBtn(submitBtn, 'SUBMIT', current.length === 4);

        if (state !== 'playing') {
          ctx.fillStyle = 'rgba(5,4,10,0.78)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = state === 'won' ? '#34d399' : '#fb7185';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText(state === 'won' ? 'CODE CRACKED' : 'OUT OF GUESSES', W / 2, H / 2 - 40);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 18px "Segoe UI", sans-serif';
          ctx.fillText(state === 'won' ? 'Solved in ' + history.length + ' guesses' : 'The code was:', W / 2, H / 2 + 2);
          for (let i = 0; i < 4; i++) peg(W / 2 - 66 + i * 44, H / 2 + 32, 15, COLORS[secret[i]], true);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 14px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 64);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to play again', W / 2, H / 2 + 96);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     SUDOKU
     ============================================================ */
  A.register({
    id: 'sudoku',
    name: 'Sudoku',
    emoji: '🔲',
    cat: 'Brain',
    blurb: 'Nine rows. Nine columns. No repeats. Good luck.',
    glow: '#22d3ee',
    lowerIsBetter: true,
    fmtBest: v => v.toFixed(1) + 's',
    mount(root, api) {
      const W = 440, H = 530, CELL = 42, BX = 31, BY = 16;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const PAD_Y = [412, 464];
      const BTN_W = 68, BTN_H = 44, PAD_X0 = 34, PAD_GAP = 8;

      let given, entries, selected, state, startTime, elapsed, conflicts, lastHud, newBest;

      function hud() {
        const filled = entries.flat().filter(Boolean).length;
        const s = 'Time <b>' + elapsed.toFixed(1) + 's</b> · Filled <b class="hud-score">' + filled + '/81</b>';
        if (s !== lastHud) { lastHud = s; api.hud(s); }
      }

      function valid(g, r, c, n) {
        for (let i = 0; i < 9; i++) {
          if (g[r][i] === n || g[i][c] === n) return false;
        }
        const br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
        for (let rr = br; rr < br + 3; rr++) for (let cc = bc; cc < bc + 3; cc++) if (g[rr][cc] === n) return false;
        return true;
      }

      function fillGrid(g) {
        for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
          if (g[r][c]) continue;
          for (const n of A.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
            if (valid(g, r, c, n)) {
              g[r][c] = n;
              if (fillGrid(g)) return true;
              g[r][c] = 0;
            }
          }
          return false;
        }
        return true;
      }

      function computeConflicts() {
        const bad = new Set();
        const check = arr => {
          const seen = {};
          for (const { r, c } of arr) {
            const v = entries[r][c];
            if (!v) continue;
            if (seen[v]) { bad.add(seen[v].r + ',' + seen[v].c); bad.add(r + ',' + c); }
            else seen[v] = { r, c };
          }
        };
        for (let i = 0; i < 9; i++) {
          check(Array.from({ length: 9 }, (_, c) => ({ r: i, c })));
          check(Array.from({ length: 9 }, (_, r) => ({ r, c: i })));
          const br = Math.floor(i / 3) * 3, bc = (i % 3) * 3;
          check(Array.from({ length: 9 }, (_, k) => ({ r: br + Math.floor(k / 3), c: bc + k % 3 })));
        }
        conflicts = bad;
      }

      function checkWin() {
        if (entries.flat().some(v => !v) || conflicts.size) return;
        state = 'won';
        elapsed = startTime ? (performance.now() - startTime) / 1000 : 0;
        newBest = api.submit(Math.round(elapsed * 10) / 10);
        api.sfx('win');
      }

      function setCell(r, c, n) {
        if (state !== 'playing' || given[r][c]) return;
        if (!startTime) startTime = performance.now();
        entries[r][c] = n;
        api.sfx(n ? 'drop' : 'move');
        computeConflicts();
        checkWin();
        hud();
      }

      function reset() {
        const g = Array.from({ length: 9 }, () => Array(9).fill(0));
        fillGrid(g);
        const order = A.shuffle(Array.from({ length: 81 }, (_, i) => i));
        for (let i = 0; i < 48; i++) g[Math.floor(order[i] / 9)][order[i] % 9] = 0;
        given = g.map(row => row.map(v => !!v));
        entries = g.map(row => row.slice());
        selected = null;
        state = 'playing';
        startTime = 0;
        elapsed = 0;
        conflicts = new Set();
        lastHud = '';
        newBest = false;
        computeConflicts();
        hud();
      }

      const bar = A.el('div', 'mini-bar');
      const newBtn = A.el('button', 'btn small', '↻ New puzzle');
      newBtn.type = 'button';
      bar.appendChild(newBtn);
      root.appendChild(bar);
      newBtn.addEventListener('click', reset);

      api.pointer(view, {
        down: p => {
          if (state === 'won') { reset(); return; }
          const c = Math.floor((p.x - BX) / CELL);
          const r = Math.floor((p.y - BY) / CELL);
          if (r >= 0 && r < 9 && c >= 0 && c < 9) { selected = { r, c }; api.sfx('click'); return; }
          // number pad
          for (let row = 0; row < 2; row++) {
            for (let i = 0; i < 5; i++) {
              const x = PAD_X0 + i * (BTN_W + PAD_GAP), y = PAD_Y[row];
              if (p.x >= x && p.x <= x + BTN_W && p.y >= y && p.y <= y + BTN_H) {
                const idx = row * 5 + i;
                const val = idx === 9 ? 0 : idx + 1;
                if (selected) setCell(selected.r, selected.c, val);
                return;
              }
            }
          }
        }
      });

      api.onKey(e => {
        if (state === 'won') { if (e.code === 'Space' || e.code === 'Enter') reset(); return; }
        if (e.code.startsWith('Arrow')) {
          const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.code];
          const r = selected ? selected.r : 0, c = selected ? selected.c : 0;
          selected = { r: A.clamp(r + d[0], 0, 8), c: A.clamp(c + d[1], 0, 8) };
          return;
        }
        if (e.code === 'Backspace' || e.code === 'Delete') { if (selected) setCell(selected.r, selected.c, 0); return; }
        const m = /^Digit([1-9])$/.exec(e.code);
        if (m && selected) setCell(selected.r, selected.c, Number(m[1]));
      });

      reset();

      api.loop(dt => {
        if (state === 'playing' && startTime) {
          elapsed = (performance.now() - startTime) / 1000;
          hud();
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0d1422');
        bg.addColorStop(1, '#060910');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // selection highlight
        if (selected) {
          const { r, c } = selected;
          ctx.fillStyle = 'rgba(34,211,238,0.06)';
          for (let i = 0; i < 9; i++) {
            ctx.fillRect(BX + i * CELL, BY + r * CELL, CELL, CELL);
            ctx.fillRect(BX + c * CELL, BY + i * CELL, CELL, CELL);
          }
          const br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
          ctx.fillStyle = 'rgba(34,211,238,0.05)';
          ctx.fillRect(BX + bc * CELL, BY + br * CELL, CELL * 3, CELL * 3);
          ctx.fillStyle = 'rgba(34,211,238,0.18)';
          ctx.fillRect(BX + c * CELL, BY + r * CELL, CELL, CELL);
        }

        for (let r = 0; r < 9; r++) {
          for (let c = 0; c < 9; c++) {
            const x = BX + c * CELL, y = BY + r * CELL;
            ctx.strokeStyle = 'rgba(255,255,255,0.07)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, y + 0.5, CELL, CELL);
            const v = entries[r][c];
            if (!v) continue;
            const bad = conflicts.has(r + ',' + c);
            ctx.fillStyle = bad ? '#fb7185' : given[r][c] ? '#e2e8f0' : '#22d3ee';
            ctx.font = (given[r][c] ? '800 ' : '700 ') + '22px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(String(v), x + CELL / 2, y + CELL / 2 + 8);
            ctx.textAlign = 'left';
          }
        }

        // grid lines
        for (let i = 0; i <= 9; i++) {
          ctx.strokeStyle = i % 3 === 0 ? 'rgba(34,211,238,0.45)' : 'rgba(255,255,255,0.08)';
          ctx.lineWidth = i % 3 === 0 ? 2.5 : 1;
          ctx.beginPath();
          ctx.moveTo(BX + i * CELL, BY);
          ctx.lineTo(BX + i * CELL, BY + 9 * CELL);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(BX, BY + i * CELL);
          ctx.lineTo(BX + 9 * CELL, BY + i * CELL);
          ctx.stroke();
        }

        // number pad
        for (let row = 0; row < 2; row++) {
          for (let i = 0; i < 5; i++) {
            const idx = row * 5 + i;
            const x = PAD_X0 + i * (BTN_W + PAD_GAP), y = PAD_Y[row];
            ctx.fillStyle = idx === 9 ? 'rgba(251,113,133,0.12)' : 'rgba(255,255,255,0.06)';
            A.roundRect(ctx, x, y, BTN_W, BTN_H, 10);
            ctx.fill();
            ctx.strokeStyle = idx === 9 ? 'rgba(251,113,133,0.3)' : 'rgba(255,255,255,0.12)';
            ctx.lineWidth = 1;
            A.roundRect(ctx, x, y, BTN_W, BTN_H, 10);
            ctx.stroke();
            ctx.fillStyle = idx === 9 ? '#fb7185' : '#e2e8f0';
            ctx.font = '800 20px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(idx === 9 ? '✕' : String(idx + 1), x + BTN_W / 2, y + 29);
            ctx.textAlign = 'left';
          }
        }

        if (state === 'won') {
          ctx.fillStyle = 'rgba(5,8,15,0.74)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#34d399';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('SOLVED!', W / 2, H / 2 - 24);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText(elapsed.toFixed(1) + ' seconds', W / 2, H / 2 + 16);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 46);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap for a fresh puzzle', W / 2, H / 2 + 82);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     NONOGRAM
     ============================================================ */
  A.register({
    id: 'nonogram',
    name: 'Nonogram',
    emoji: '🔳',
    cat: 'Brain',
    blurb: 'Read the clues. Paint the hidden picture.',
    glow: '#22d3ee',
    lowerIsBetter: true,
    fmtBest: v => v.toFixed(1) + 's',
    mount(root, api) {
      const N = 8, CELL = 40, GX = 96, GY = 96, W = 440, H = 440;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let solution, rowClues, colClues, grid, mode, state, startTime, elapsed, lastHud, newBest;

      function runs(arr) {
        const out = [];
        let n = 0;
        for (const v of arr) {
          if (v) n++;
          else if (n) { out.push(n); n = 0; }
        }
        if (n) out.push(n);
        return out.length ? out : [0];
      }

      function hud() {
        const filled = grid.flat().filter(v => v === 1).length;
        const s = 'Time <b>' + elapsed.toFixed(1) + 's</b> · Painted <b class="hud-score">' + filled + '</b>';
        if (s !== lastHud) { lastHud = s; api.hud(s); }
      }

      function makePuzzle() {
        solution = Array.from({ length: N }, () => Array.from({ length: N }, () => Math.random() < 0.45 ? 1 : 0));
        rowClues = solution.map(row => runs(row));
        colClues = Array.from({ length: N }, (_, c) => runs(solution.map(row => row[c])));
        grid = Array.from({ length: N }, () => Array(N).fill(0));
        mode = 'fill';
        state = 'playing';
        startTime = performance.now();
        elapsed = 0;
        lastHud = '';
        newBest = false;
        paintModeBtn();
        hud();
      }

      function paintModeBtn() {
        modeBtn.textContent = mode === 'fill' ? 'Mode: Paint' : 'Mode: ✕ Mark';
        modeBtn.classList.toggle('primary', mode === 'mark');
      }

      function checkWin() {
        const rowOk = grid.every((row, r) => runs(row.map(v => v === 1 ? 1 : 0)).join(',') === rowClues[r].join(','));
        if (!rowOk) return;
        for (let c = 0; c < N; c++) {
          if (runs(grid.map(row => row[c] === 1 ? 1 : 0)).join(',') !== colClues[c].join(',')) return;
        }
        state = 'won';
        elapsed = (performance.now() - startTime) / 1000;
        newBest = api.submit(Math.round(elapsed * 10) / 10);
        api.sfx('win');
      }

      function clickCell(r, c, right) {
        if (state !== 'playing') { makePuzzle(); return; }
        if (right || mode === 'mark') grid[r][c] = grid[r][c] === 2 ? 0 : 2;
        else grid[r][c] = grid[r][c] === 1 ? 0 : 1;
        api.sfx('click');
        checkWin();
      }

      const bar = A.el('div', 'mini-bar');
      const modeBtn = A.el('button', 'btn small', 'Mode: Paint');
      const newBtn = A.el('button', 'btn small', '↻ New puzzle');
      modeBtn.type = newBtn.type = 'button';
      bar.append(modeBtn, newBtn);
      root.appendChild(bar);
      modeBtn.addEventListener('click', () => { mode = mode === 'fill' ? 'mark' : 'fill'; paintModeBtn(); api.sfx('click'); });
      newBtn.addEventListener('click', makePuzzle);

      api.pointer(view, {
        down: (p, e) => {
          if (state === 'won') { makePuzzle(); return; }
          const c = Math.floor((p.x - GX) / CELL);
          const r = Math.floor((p.y - GY) / CELL);
          if (r < 0 || r >= N || c < 0 || c >= N) return;
          clickCell(r, c, e.button === 2);
        }
      });
      api.on(view.el, 'contextmenu', e => e.preventDefault());

      makePuzzle();

      api.loop(dt => {
        if (state === 'playing') {
          elapsed = (performance.now() - startTime) / 1000;
          hud();
        }
        if (state === 'won' && (keys.hit('Space') || keys.hit('Enter'))) makePuzzle();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0d1422');
        bg.addColorStop(1, '#060910');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // row clues
        ctx.textAlign = 'right';
        ctx.font = '700 15px "Segoe UI", sans-serif';
        for (let r = 0; r < N; r++) {
          const y = GY + r * CELL + CELL / 2 + 5;
          const clues = rowClues[r];
          let x = GX - 10;
          for (let i = clues.length - 1; i >= 0; i--) {
            const done = runs(grid[r].map(v => v === 1 ? 1 : 0)).join(',') === rowClues[r].join(',');
            ctx.fillStyle = done ? 'rgba(52,211,153,0.9)' : 'rgba(203,213,225,0.8)';
            ctx.fillText(String(clues[i]), x, y);
            x -= 20;
          }
        }
        // col clues
        ctx.textAlign = 'center';
        for (let c = 0; c < N; c++) {
          const x = GX + c * CELL + CELL / 2;
          const clues = colClues[c];
          let y = GY - 10;
          for (let i = clues.length - 1; i >= 0; i--) {
            const done = runs(grid.map(row => row[c] === 1 ? 1 : 0)).join(',') === colClues[c].join(',');
            ctx.fillStyle = done ? 'rgba(52,211,153,0.9)' : 'rgba(203,213,225,0.8)';
            ctx.fillText(String(clues[i]), x, y);
            y -= 19;
          }
        }
        ctx.textAlign = 'left';

        // grid
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const x = GX + c * CELL, y = GY + r * CELL;
            ctx.fillStyle = 'rgba(255,255,255,0.025)';
            ctx.fillRect(x, y, CELL, CELL);
            if (grid[r][c] === 1) {
              const g = ctx.createLinearGradient(x, y, x, y + CELL);
              g.addColorStop(0, '#67e8f9');
              g.addColorStop(1, '#0e7490');
              ctx.fillStyle = g;
              ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
              ctx.fillStyle = 'rgba(255,255,255,0.25)';
              ctx.fillRect(x + 3, y + 3, CELL - 6, 3);
            } else if (grid[r][c] === 2) {
              ctx.strokeStyle = 'rgba(139,147,173,0.65)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(x + 14, y + 14); ctx.lineTo(x + CELL - 14, y + CELL - 14);
              ctx.moveTo(x + CELL - 14, y + 14); ctx.lineTo(x + 14, y + CELL - 14);
              ctx.stroke();
            }
            ctx.strokeStyle = 'rgba(255,255,255,0.07)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, y + 0.5, CELL, CELL);
          }
        }
        ctx.strokeStyle = 'rgba(34,211,238,0.5)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(GX - 1, GY - 1, N * CELL + 2, N * CELL + 2);

        if (state === 'won') {
          ctx.fillStyle = 'rgba(5,8,15,0.76)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#34d399';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('PICTURE PERFECT', W / 2, H / 2 - 18);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText(elapsed.toFixed(1) + ' seconds', W / 2, H / 2 + 20);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 48);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space for a new puzzle', W / 2, H / 2 + 84);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     TRIVIA
     ============================================================ */
  A.register({
    id: 'trivia',
    name: 'Trivia',
    emoji: '🧠',
    cat: 'Brain',
    blurb: 'Ten questions. Four choices. No pressure.',
    glow: '#8b5cf6',
    fmtBest: v => v + '/10',
    mount(root, api) {
      const QUESTIONS = [
        { q: 'Which planet is known as the Red Planet?', options: ['Venus', 'Mars', 'Jupiter', 'Mercury'], a: 1 },
        { q: 'What is the largest ocean on Earth?', options: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], a: 2 },
        { q: 'Who painted the Mona Lisa?', options: ['Michelangelo', 'Vincent van Gogh', 'Pablo Picasso', 'Leonardo da Vinci'], a: 3 },
        { q: 'How many strings does a standard guitar have?', options: ['4', '6', '7', '12'], a: 1 },
        { q: 'What is the chemical symbol for gold?', options: ['Go', 'Gd', 'Au', 'Ag'], a: 2 },
        { q: 'What is the capital of Japan?', options: ['Osaka', 'Kyoto', 'Tokyo', 'Nagoya'], a: 2 },
        { q: 'Which is the fastest land animal?', options: ['Lion', 'Cheetah', 'Greyhound', 'Horse'], a: 1 },
        { q: 'How many legs does a spider have?', options: ['6', '8', '10', '12'], a: 1 },
        { q: 'What does HTTP stand for?', options: ['HyperText Transfer Protocol', 'High Tech Transfer Process', 'Hyperlink Text Transit Protocol', 'Home Tool Transfer Protocol'], a: 0 },
        { q: 'Which planet is closest to the Sun?', options: ['Venus', 'Earth', 'Mercury', 'Mars'], a: 2 },
        { q: 'What is the largest mammal?', options: ['Elephant', 'Blue whale', 'Giraffe', 'Orca'], a: 1 },
        { q: 'Who wrote Romeo and Juliet?', options: ['Charles Dickens', 'William Shakespeare', 'Jane Austen', 'Homer'], a: 1 },
        { q: 'What is 7 × 8?', options: ['54', '56', '58', '64'], a: 1 },
        { q: 'At sea level, water boils at what temperature in Celsius?', options: ['90', '100', '110', '120'], a: 1 },
        { q: 'On which continent is Egypt?', options: ['Asia', 'Africa', 'Europe', 'Australia'], a: 1 },
        { q: 'What is the square root of 81?', options: ['7', '8', '9', '11'], a: 2 },
        { q: 'Which gas do plants absorb from the air?', options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Helium'], a: 1 },
        { q: 'How many continents are there?', options: ['5', '6', '7', '8'], a: 2 },
        { q: 'What is the capital of Canada?', options: ['Toronto', 'Vancouver', 'Montreal', 'Ottawa'], a: 3 },
        { q: 'Which instrument has 88 keys?', options: ['Guitar', 'Piano', 'Violin', 'Trumpet'], a: 1 },
        { q: 'Which language has the most native speakers?', options: ['English', 'Spanish', 'Mandarin Chinese', 'Hindi'], a: 2 },
        { q: 'Which country hosted the 2016 Summer Olympics?', options: ['China', 'Brazil', 'United Kingdom', 'Japan'], a: 1 },
        { q: 'Who developed the theory of relativity?', options: ['Isaac Newton', 'Nikola Tesla', 'Albert Einstein', 'Galileo Galilei'], a: 2 },
        { q: 'What is the largest planet in our solar system?', options: ['Saturn', 'Neptune', 'Jupiter', 'Earth'], a: 2 },
        { q: 'What is a group of lions called?', options: ['Pack', 'Pride', 'Herd', 'Flock'], a: 1 },
        { q: 'How many degrees are in a right angle?', options: ['45', '90', '180', '360'], a: 1 },
        { q: 'What is the currency of Japan?', options: ['Won', 'Yuan', 'Yen', 'Ringgit'], a: 2 },
        { q: 'Which sea creature has eight arms?', options: ['Squid', 'Octopus', 'Jellyfish', 'Starfish'], a: 1 },
        { q: 'What is the tallest mountain above sea level?', options: ['K2', 'Mount Everest', 'Denali', 'Kilimanjaro'], a: 1 },
        { q: 'In which country is the Eiffel Tower?', options: ['Italy', 'Spain', 'France', 'Belgium'], a: 2 },
        { q: 'What is the hardest natural substance?', options: ['Quartz', 'Diamond', 'Titanium', 'Granite'], a: 1 },
        { q: 'How many minutes are in a full day?', options: ['1080', '1240', '1440', '1600'], a: 2 },
        { q: 'What is the main ingredient in guacamole?', options: ['Tomato', 'Avocado', 'Lime', 'Cucumber'], a: 1 },
        { q: 'What is the smallest prime number?', options: ['0', '1', '2', '3'], a: 2 },
        { q: 'What color are emeralds?', options: ['Blue', 'Red', 'Green', 'Purple'], a: 2 },
        { q: 'How many players from one soccer team are on the field?', options: ['9', '10', '11', '12'], a: 2 },
        { q: 'What does CPU stand for?', options: ['Central Processing Unit', 'Computer Power Unit', 'Central Program Utility', 'Core Processing User'], a: 0 },
        { q: 'What is the capital of Australia?', options: ['Sydney', 'Melbourne', 'Canberra', 'Perth'], a: 2 },
        { q: 'How many teeth does an adult human typically have?', options: ['28', '30', '32', '36'], a: 2 },
        { q: 'What year did the Berlin Wall fall?', options: ['1985', '1989', '1991', '1993'], a: 1 }
      ];

      const wrap = A.el('div', 'trivia-wrap');
      root.appendChild(wrap);

      let queue, idx, score, locked;

      function hud() {
        api.hud('Question <b class="hud-score">' + Math.min(idx + 1, 10) + '/10</b> · Correct <b>' + score + '</b>');
      }

      function reset() {
        queue = A.shuffle(QUESTIONS.slice()).slice(0, 10);
        idx = 0;
        score = 0;
        locked = false;
        render();
        hud();
      }

      function render() {
        if (idx >= queue.length) { finish(); return; }
        locked = false;
        const q = queue[idx];
        const opts = A.shuffle(q.options.map((text, i) => ({ text, correct: i === q.a })));
        wrap.innerHTML = '';
        const top = A.el('div', 'trivia-top', '<span>Question ' + (idx + 1) + ' of 10</span><span>Score ' + score + '</span>');
        const qEl = A.el('div', 'trivia-q', q.q);
        const list = A.el('div', 'trivia-options');
        const feedback = A.el('div', 'trivia-feedback');

        opts.forEach(o => {
          const b = A.el('button', 'trivia-opt', o.text);
          b.type = 'button';
          b.addEventListener('click', () => {
            if (locked) return;
            locked = true;
            [...list.children].forEach(x => { x.disabled = true; });
            b.classList.add(o.correct ? 'correct' : 'wrong');
            if (!o.correct) {
              const right = [...list.children][opts.findIndex(x => x.correct)];
              right.classList.add('correct');
            }
            if (o.correct) { score++; api.sfx('match'); }
            else api.sfx('buzzer');
            feedback.innerHTML = '<span>' + (o.correct ? 'Correct!' : 'Not quite.') + '</span>';
            const next = A.el('button', 'btn small primary', idx === 9 ? 'See results' : 'Next question');
            next.type = 'button';
            next.addEventListener('click', () => { idx++; render(); hud(); });
            feedback.appendChild(next);
            hud();
          });
          list.appendChild(b);
        });

        wrap.append(top, qEl, list, feedback);
      }

      function finish() {
        const isBest = api.submit(score);
        wrap.innerHTML = '';
        const final = A.el('div', 'trivia-final');
        const verdict = score === 10 ? 'Flawless. Absolutely glowing.'
          : score >= 7 ? 'Sharp brain. Very neon.'
          : score >= 4 ? 'Solid. The arcade believes in you.'
          : 'Rough one. Run it back?';
        final.innerHTML = '<div class="big">' + score + '/10</div><p class="muted">' + verdict + (isBest ? ' · ★ new best' : '') + '</p>';
        const btn = A.el('button', 'btn primary', 'Play again');
        btn.type = 'button';
        btn.addEventListener('click', reset);
        final.appendChild(btn);
        wrap.appendChild(final);
        api.sfx('win');
        api.hud('Final score <b class="hud-score">' + score + '/10</b>');
      }

      reset();
    }
  });
})();
