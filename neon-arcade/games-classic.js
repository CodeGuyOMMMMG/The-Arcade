/* NEON ARCADE — classics */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     TETRIS
     ============================================================ */
  A.register({
    id: 'tetris',
    name: 'Tetris',
    emoji: '🟪',
    cat: 'Classics',
    blurb: 'The falling-block granddaddy. Still undefeated.',
    glow: '#a78bfa',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 420, H = 560, COLS = 10, ROWS = 20, CELL = 26, BX = 24, BY = 20;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const SHAPES = {
        I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
        J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
        L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
        O: [[1, 1], [1, 1]],
        S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
        T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
        Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]]
      };
      const COLORS = { I: '#22d3ee', J: '#60a5fa', L: '#fb923c', O: '#facc15', S: '#4ade80', T: '#c084fc', Z: '#fb7185' };

      let board, cur, next, bag, score, lines, level, dropAcc, state, newBest, time, dasDir, dasTimer;

      function hud() {
        api.hud('Score <b class="hud-score">' + score + '</b> · Lines <b>' + lines + '</b> · Level <b>' + level + '</b>');
      }

      function nextFromBag() {
        if (!bag.length) bag = A.shuffle(Object.keys(SHAPES));
        const k = bag.pop();
        return { shape: SHAPES[k].map(r => r.slice()), color: COLORS[k], key: k };
      }

      function collide(shape, ox, oy) {
        for (let r = 0; r < shape.length; r++) {
          for (let c = 0; c < shape[r].length; c++) {
            if (!shape[r][c]) continue;
            const x = ox + c, y = oy + r;
            if (x < 0 || x >= COLS || y >= ROWS) return true;
            if (y >= 0 && board[y][x]) return true;
          }
        }
        return false;
      }

      function rotateMatrix(m, dir) {
        const N = m.length;
        const out = Array.from({ length: N }, () => Array(N).fill(0));
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          if (dir > 0) out[c][N - 1 - r] = m[r][c];
          else out[N - 1 - c][r] = m[r][c];
        }
        return out;
      }

      function spawn() {
        cur = { shape: next.shape, color: next.color, x: Math.floor((COLS - next.shape[0].length) / 2), y: 0 };
        next = nextFromBag();
        if (collide(cur.shape, cur.x, cur.y)) gameOver();
      }

      function gameOver() {
        state = 'over';
        newBest = api.submit(score);
        api.sfx('lose');
      }

      function reset() {
        board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
        bag = [];
        score = 0;
        lines = 0;
        level = 1;
        dropAcc = 0;
        dasDir = 0;
        dasTimer = 0;
        time = 0;
        newBest = false;
        state = 'ready';
        next = nextFromBag();
        spawn();
        hud();
      }

      function move(dx) {
        if (!collide(cur.shape, cur.x + dx, cur.y)) {
          cur.x += dx;
          api.sfx('move');
        }
      }

      function rotate(dir) {
        const shape = rotateMatrix(cur.shape, dir);
        const kicks = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1]];
        for (const [dx, dy] of kicks) {
          if (!collide(shape, cur.x + dx, cur.y + dy)) {
            cur.shape = shape;
            cur.x += dx;
            cur.y += dy;
            api.sfx('flip');
            return;
          }
        }
      }

      function lockPiece() {
        let out = false;
        for (let r = 0; r < cur.shape.length; r++) {
          for (let c = 0; c < cur.shape[r].length; c++) {
            if (!cur.shape[r][c]) continue;
            const x = cur.x + c, y = cur.y + r;
            if (y < 0) { out = true; continue; }
            board[y][x] = cur.color;
          }
        }
        if (out) { gameOver(); return; }
        api.sfx('drop');
        const kept = board.filter(row => !row.every(Boolean));
        const cleared = ROWS - kept.length;
        if (cleared) {
          while (kept.length < ROWS) kept.unshift(Array(COLS).fill(null));
          board = kept;
          lines += cleared;
          level = 1 + Math.floor(lines / 10);
          score += [0, 100, 300, 500, 800][cleared] * level;
          api.sfx(cleared >= 4 ? 'win' : 'line');
        }
        spawn();
        dropAcc = 0;
        hud();
      }

      function hardDrop() {
        let d = 0;
        while (!collide(cur.shape, cur.x, cur.y + 1)) { cur.y++; d++; }
        score += d * 2;
        lockPiece();
      }

      function block(px, py, size, color, alpha) {
        if (alpha != null) ctx.globalAlpha = alpha;
        const g = ctx.createLinearGradient(px, py, px, py + size);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0.42)');
        ctx.fillStyle = g;
        A.roundRect(ctx, px, py, size, size, Math.max(3, size * 0.18));
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        A.roundRect(ctx, px + size * 0.14, py + size * 0.12, size * 0.72, size * 0.12, 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      function drawPreview() {
        const px0 = 312, py0 = 86, box = 96;
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        A.roundRect(ctx, px0 - 6, py0 - 6, box + 12, box + 12, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.10)';
        ctx.lineWidth = 1;
        A.roundRect(ctx, px0 - 6, py0 - 6, box + 12, box + 12, 12);
        ctx.stroke();

        const cells = [];
        for (let r = 0; r < next.shape.length; r++) for (let c = 0; c < next.shape[r].length; c++) if (next.shape[r][c]) cells.push([r, c]);
        const minR = Math.min(...cells.map(x => x[0])), maxR = Math.max(...cells.map(x => x[0]));
        const minC = Math.min(...cells.map(x => x[1])), maxC = Math.max(...cells.map(x => x[1]));
        const size = 17;
        const ox = px0 + (box - (maxC - minC + 1) * size) / 2;
        const oy = py0 + (box - (maxR - minR + 1) * size) / 2;
        for (const [r, c] of cells) block(ox + (c - minC) * size, oy + (r - minR) * size, size, next.color);

        ctx.fillStyle = 'rgba(139,147,173,0.8)';
        ctx.font = '800 11px "Segoe UI", sans-serif';
        ctx.letterSpacing = '2px';
        ctx.fillText('NEXT', px0, py0 - 16);
        ctx.letterSpacing = '0px';
      }

      api.pointer(view, {
        down: () => {
          if (state === 'ready') state = 'playing';
          else if (state === 'over') reset();
          else if (state === 'paused') state = 'playing';
        }
      });

      api.controls(keys, [
        { label: '◀', code: 'ArrowLeft', aria: 'Move left' },
        { label: '▶', code: 'ArrowRight', aria: 'Move right' },
        { label: '↻', code: 'ArrowUp', aria: 'Rotate' },
        { label: '▼', code: 'ArrowDown', aria: 'Soft drop' },
        { label: '⤓', code: 'Space', aria: 'Hard drop' }
      ]);

      reset();

      api.loop(dt => {
        time += dt;

        let consumed = false;
        if (state === 'ready' && (keys.hit('Space') || keys.hit('Enter'))) { state = 'playing'; consumed = true; }
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) { reset(); consumed = true; }
        if (keys.hit('KeyP')) {
          if (state === 'playing') state = 'paused';
          else if (state === 'paused') state = 'playing';
        }

        if (state === 'playing') {
          const left = keys.down('ArrowLeft') || keys.down('KeyA');
          const right = keys.down('ArrowRight') || keys.down('KeyD');
          const dir = left && !right ? -1 : right && !left ? 1 : 0;
          if (dir) {
            const hit = dir === -1 ? (keys.hit('ArrowLeft') || keys.hit('KeyA')) : (keys.hit('ArrowRight') || keys.hit('KeyD'));
            if (hit || dasDir !== dir) {
              move(dir);
              dasDir = dir;
              dasTimer = 0.16;
            } else {
              dasTimer -= dt;
              if (dasTimer <= 0) { move(dir); dasTimer = 0.045; }
            }
          } else dasDir = 0;

          if (keys.hit('ArrowUp') || keys.hit('KeyX')) rotate(1);
          if (keys.hit('KeyZ')) rotate(-1);
          if (keys.hit('Space') && !consumed) hardDrop();

          if (state === 'playing') {
            dropAcc += dt;
            const soft = keys.down('ArrowDown');
            const interval = soft ? 0.045 : Math.max(0.06, 0.72 * Math.pow(0.85, level - 1));
            let guard = 0;
            while (dropAcc >= interval && guard++ < 22 && state === 'playing') {
              dropAcc -= interval;
              if (!collide(cur.shape, cur.x, cur.y + 1)) {
                cur.y++;
                if (soft) score += 1;
              } else {
                lockPiece();
                break;
              }
            }
          }
          hud();
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0d0b1a');
        bg.addColorStop(1, '#06050c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // board frame
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        A.roundRect(ctx, BX - 8, BY - 8, COLS * CELL + 16, ROWS * CELL + 16, 14);
        ctx.fill();
        ctx.strokeStyle = 'rgba(167,139,250,0.22)';
        ctx.lineWidth = 1.5;
        A.roundRect(ctx, BX - 8, BY - 8, COLS * CELL + 16, ROWS * CELL + 16, 14);
        ctx.stroke();

        // grid
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 1;
        for (let x = 1; x < COLS; x++) {
          ctx.beginPath(); ctx.moveTo(BX + x * CELL + 0.5, BY); ctx.lineTo(BX + x * CELL + 0.5, BY + ROWS * CELL); ctx.stroke();
        }
        for (let y = 1; y < ROWS; y++) {
          ctx.beginPath(); ctx.moveTo(BX, BY + y * CELL + 0.5); ctx.lineTo(BX + COLS * CELL, BY + y * CELL + 0.5); ctx.stroke();
        }

        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          if (board[r][c]) block(BX + c * CELL + 1, BY + r * CELL + 1, CELL - 2, board[r][c]);
        }

        if (state !== 'over') {
          let gy = cur.y;
          while (!collide(cur.shape, cur.x, gy + 1)) gy++;
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 2;
          for (let r = 0; r < cur.shape.length; r++) for (let c = 0; c < cur.shape[r].length; c++) {
            if (!cur.shape[r][c] || gy + r < 0) continue;
            A.roundRect(ctx, BX + (cur.x + c) * CELL + 2.5, BY + (gy + r) * CELL + 2.5, CELL - 5, CELL - 5, 4);
            ctx.stroke();
          }
          for (let r = 0; r < cur.shape.length; r++) for (let c = 0; c < cur.shape[r].length; c++) {
            if (!cur.shape[r][c] || cur.y + r < 0) continue;
            block(BX + (cur.x + c) * CELL + 1, BY + (cur.y + r) * CELL + 1, CELL - 2, cur.color);
          }
        }

        drawPreview();

        // side hints
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.font = '700 11px "Segoe UI", sans-serif';
        ctx.fillText('LEVEL ' + level, 318, 250);
        ctx.fillText('LINES ' + lines, 318, 270);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.font = '600 10px "Segoe UI", sans-serif';
        ctx.fillText('← → move', 318, 320);
        ctx.fillText('↑ / X rotate', 318, 338);
        ctx.fillText('Z rotate back', 318, 356);
        ctx.fillText('SPACE drop', 318, 374);
        ctx.fillText('P pause', 318, 392);

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,4,12,0.62)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          const g = ctx.createLinearGradient(80, 0, 340, 0);
          g.addColorStop(0, '#a78bfa');
          g.addColorStop(1, '#22d3ee');
          ctx.fillStyle = g;
          ctx.font = '900 46px "Segoe UI", sans-serif';
          ctx.fillText('TETRIS', W / 2, H / 2 - 40);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Clear lines. Do not top out.', W / 2, H / 2 + 2);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to start', W / 2, H / 2 + 42);
          ctx.textAlign = 'left';
        }

        if (state === 'paused') {
          ctx.fillStyle = 'rgba(5,4,12,0.62)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#eef2ff';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('PAUSED', W / 2, H / 2);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press P to resume', W / 2, H / 2 + 34);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,4,12,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('TOP OUT', W / 2, H / 2 - 36);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText('Score  ' + score, W / 2, H / 2 + 4);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 32);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to try again', W / 2, H / 2 + 68);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     TIC-TAC-TOE
     ============================================================ */
  A.register({
    id: 'tic-tac-toe',
    name: 'Tic-Tac-Toe',
    emoji: '⭕',
    cat: 'Classics',
    blurb: 'Beat the CPU. It makes mistakes. Sometimes.',
    glow: '#22d3ee',
    fmtBest: v => v + ' win streak',
    mount(root, api) {
      const W = 420, H = 440, BX = 30, BY = 20, CELL = 120;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

      let b, state, result, wins, losses, draws, streak, gen, time;

      function hud() {
        api.hud('W <b class="hud-score">' + wins + '</b> · L <b>' + losses + '</b> · D <b>' + draws + '</b> · Streak <b>' + streak + '</b>');
      }

      function winner(board) {
        for (const [x, y, z] of LINES) {
          if (board[x] && board[x] === board[y] && board[x] === board[z]) return { w: board[x], line: [x, y, z] };
        }
        if (board.every(Boolean)) return { w: 'draw' };
        return null;
      }

      function minimax(board, turn) {
        const res = winner(board);
        if (res) {
          if (res.w === 'O') return { score: 10 };
          if (res.w === 'X') return { score: -10 };
          return { score: 0 };
        }
        let best = turn === 'O' ? { score: -Infinity } : { score: Infinity };
        for (let i = 0; i < 9; i++) {
          if (board[i]) continue;
          board[i] = turn;
          const r = minimax(board, turn === 'O' ? 'X' : 'O');
          board[i] = null;
          if (turn === 'O' ? r.score > best.score : r.score < best.score) best = { score: r.score, move: i };
        }
        return best;
      }

      function reset() {
        gen++;
        b = Array(9).fill(null);
        state = 'playing';
        result = null;
        time = 0;
      }

      function finish(res) {
        result = res;
        state = 'result';
        if (res.w === 'X') {
          wins++;
          streak++;
          api.submit(streak);
          api.sfx('win');
        } else if (res.w === 'O') {
          losses++;
          streak = 0;
          api.sfx('lose');
        } else {
          draws++;
          streak = 0;
          api.sfx('move');
        }
        hud();
      }

      function checkBoard() {
        const res = winner(b);
        if (res) { finish(res); return true; }
        return false;
      }

      function aiTurn() {
        const my = gen;
        api.timeout(() => {
          if (my !== gen || state !== 'ai') return;
          const empty = b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
          if (!empty.length) return;
          let move;
          if (Math.random() < 0.15) move = A.pick(empty);
          else move = minimax(b.slice(), 'O').move;
          if (move == null) move = A.pick(empty);
          b[move] = 'O';
          api.sfx('flip');
          if (!checkBoard()) state = 'playing';
        }, 380);
      }

      function play(index) {
        if (state === 'result') { reset(); return; }
        if (state !== 'playing' || b[index]) return;
        b[index] = 'X';
        api.sfx('click');
        if (checkBoard()) return;
        state = 'ai';
        aiTurn();
      }

      api.pointer(view, {
        down: p => {
          const c = Math.floor((p.x - BX) / CELL);
          const r = Math.floor((p.y - BY) / CELL);
          if (r < 0 || r > 2 || c < 0 || c > 2) return;
          play(r * 3 + c);
        }
      });

      wins = 0; losses = 0; draws = 0; streak = 0; gen = 0;
      reset();
      hud();

      api.loop(dt => {
        time += dt;
        if (state === 'result' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0c1220');
        bg.addColorStop(1, '#06080f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // board panel
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        A.roundRect(ctx, BX - 10, BY - 10, 380, 380, 18);
        ctx.fill();

        for (let i = 0; i < 9; i++) {
          const r = Math.floor(i / 3), c = i % 3;
          const x = BX + c * CELL, y = BY + r * CELL;
          if (result && result.line && result.line.includes(i)) {
            ctx.fillStyle = result.w === 'X' ? 'rgba(34,211,238,0.12)' : 'rgba(244,114,182,0.12)';
            A.roundRect(ctx, x + 5, y + 5, CELL - 10, CELL - 10, 12);
            ctx.fill();
          }
          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = 1.5;
          A.roundRect(ctx, x + 5, y + 5, CELL - 10, CELL - 10, 12);
          ctx.stroke();

          const v = b[i];
          if (v === 'X') {
            const pad = 32;
            ctx.save();
            ctx.shadowColor = 'rgba(34,211,238,0.8)';
            ctx.shadowBlur = 16;
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 11;
            ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x + pad, y + pad); ctx.lineTo(x + CELL - pad, y + CELL - pad); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x + CELL - pad, y + pad); ctx.lineTo(x + pad, y + CELL - pad); ctx.stroke();
            ctx.restore();
            ctx.lineCap = 'butt';
          } else if (v === 'O') {
            ctx.save();
            ctx.shadowColor = 'rgba(244,114,182,0.8)';
            ctx.shadowBlur = 16;
            ctx.strokeStyle = '#f472b6';
            ctx.lineWidth = 11;
            ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2, CELL / 2 - 32, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
        }

        ctx.textAlign = 'center';
        let msg = 'Your turn';
        if (state === 'ai') msg = 'CPU is thinking…';
        else if (state === 'result') {
          if (result.w === 'X') msg = 'You win! Tap to play again';
          else if (result.w === 'O') msg = 'CPU wins. Tap to rematch';
          else msg = 'Draw. Tap to play again';
        }
        ctx.fillStyle = state === 'result' && result.w === 'X' ? '#34d399' : state === 'result' && result.w === 'O' ? '#fb7185' : '#8b93ad';
        ctx.font = '700 14px "Segoe UI", sans-serif';
        ctx.fillText(msg, W / 2, BY + 380 + 20);
        ctx.textAlign = 'left';

        keys.end();
      });
    }
  });

  /* ============================================================
     CONNECT FOUR
     ============================================================ */
  A.register({
    id: 'connect-four',
    name: 'Connect Four',
    emoji: '🔴',
    cat: 'Classics',
    blurb: 'Drop discs. Build a line of four. Outsmart the CPU.',
    glow: '#fbbf24',
    fmtBest: v => v + ' win streak',
    mount(root, api) {
      const W = 470, H = 460, COLS = 7, ROWS = 6, CELL = 62, BX = 18, BY = 36;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let board, state, result, gen, wins, losses, draws, streak, hoverCol, lastCell, time;

      function hud() {
        let msg = 'Your turn';
        if (state === 'ai') msg = 'CPU is thinking…';
        if (state === 'result') {
          if (result.p === 1) msg = 'You win! Tap to rematch';
          else if (result.p === 2) msg = 'CPU wins. Tap to rematch';
          else msg = 'Draw. Tap to rematch';
        }
        api.hud('W <b class="hud-score">' + wins + '</b> · L <b>' + losses + '</b> · D <b>' + draws + '</b> · ' + msg);
      }

      function reset() {
        gen++;
        board = Array(42).fill(0);
        state = 'player';
        result = null;
        hoverCol = 3;
        lastCell = null;
        time = 0;
        hud();
      }

      function dropRow(b, c) {
        for (let r = ROWS - 1; r >= 0; r--) if (!b[r * COLS + c]) return r;
        return -1;
      }

      function findWin(b) {
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const v = b[r * COLS + c];
            if (!v) continue;
            for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
              const cells = [[r, c]];
              for (let k = 1; k < 4; k++) {
                const rr = r + dr * k, cc = c + dc * k;
                if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || b[rr * COLS + cc] !== v) break;
                cells.push([rr, cc]);
              }
              if (cells.length === 4) return { p: v, cells };
            }
          }
        }
        return null;
      }

      function evalBoard(b) {
        let score = 0;
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
            for (const [dr, dc] of dirs) {
              let me = 0, opp = 0;
              for (let k = 0; k < 4; k++) {
                const rr = r + dr * k, cc = c + dc * k;
                if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) { me = opp = 0; break; }
                const v = b[rr * COLS + cc];
                if (v === 2) me++;
                else if (v === 1) opp++;
              }
              if (me && opp) continue;
              if (me) score += [0, 1, 10, 60][me];
              if (opp) score -= [0, 1, 10, 60][opp];
            }
          }
        }
        for (let r = 0; r < ROWS; r++) {
          if (b[r * COLS + 3] === 2) score += 3;
          if (b[r * COLS + 3] === 1) score -= 3;
        }
        return score;
      }

      function minimax(b, depth, maximizing, alpha, beta) {
        const w = findWin(b);
        if (w) return w.p === 2 ? 100000 + depth : -100000 - depth;
        if (depth === 0 || b.every(Boolean)) return evalBoard(b);
        if (maximizing) {
          let v = -Infinity;
          for (let c = 0; c < COLS; c++) {
            const r = dropRow(b, c);
            if (r < 0) continue;
            b[r * COLS + c] = 2;
            v = Math.max(v, minimax(b, depth - 1, false, alpha, beta));
            b[r * COLS + c] = 0;
            alpha = Math.max(alpha, v);
            if (alpha >= beta) break;
          }
          return v;
        }
        let v = Infinity;
        for (let c = 0; c < COLS; c++) {
          const r = dropRow(b, c);
          if (r < 0) continue;
          b[r * COLS + c] = 1;
          v = Math.min(v, minimax(b, depth - 1, true, alpha, beta));
          b[r * COLS + c] = 0;
          beta = Math.min(beta, v);
          if (alpha >= beta) break;
        }
        return v;
      }

      function bestMove() {
        let best = { score: -Infinity, col: 3 };
        for (let c = 0; c < COLS; c++) {
          const r = dropRow(board, c);
          if (r < 0) continue;
          board[r * COLS + c] = 2;
          const s = minimax(board, 4, false, -Infinity, Infinity);
          board[r * COLS + c] = 0;
          if (s > best.score) best = { score: s, col: c };
        }
        return best.col;
      }

      function finish(w) {
        result = w;
        state = 'result';
        if (w.p === 1) { wins++; streak++; api.submit(streak); api.sfx('win'); }
        else if (w.p === 2) { losses++; streak = 0; api.sfx('lose'); }
        else { draws++; streak = 0; api.sfx('move'); }
        hud();
      }

      function playerDrop(c) {
        if (state !== 'player') return;
        const r = dropRow(board, c);
        if (r < 0) { api.sfx('move'); return; }
        board[r * COLS + c] = 1;
        lastCell = [r, c];
        api.sfx('drop');
        const w = findWin(board);
        if (w) { finish(w); return; }
        if (board.every(Boolean)) { finish({ p: 0, cells: [] }); return; }
        state = 'ai';
        hud();
        aiMove();
      }

      function aiMove() {
        const my = gen;
        api.timeout(() => {
          if (my !== gen || state !== 'ai') return;
          const c = bestMove();
          const r = dropRow(board, c);
          if (r >= 0) {
            board[r * COLS + c] = 2;
            lastCell = [r, c];
            api.sfx('drop');
          }
          const w = findWin(board);
          if (w) finish(w);
          else if (board.every(Boolean)) finish({ p: 0, cells: [] });
          else { state = 'player'; hud(); }
        }, 430);
      }

      api.pointer(view, {
        move: p => {
          const c = Math.floor((p.x - BX) / CELL);
          if (c >= 0 && c < COLS) hoverCol = c;
        },
        down: p => {
          if (state === 'result') { reset(); return; }
          const c = Math.floor((p.x - BX) / CELL);
          if (c >= 0 && c < COLS) playerDrop(c);
        }
      });

      wins = 0; losses = 0; draws = 0; streak = 0; gen = 0;
      reset();

      api.loop(dt => {
        time += dt;
        if (state === 'result' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0c1220');
        bg.addColorStop(1, '#06080f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // board
        const bg2 = ctx.createLinearGradient(BX, BY, BX, BY + ROWS * CELL);
        bg2.addColorStop(0, '#1d4ed8');
        bg2.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = bg2;
        A.roundRect(ctx, BX, BY, COLS * CELL, ROWS * CELL, 16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        A.roundRect(ctx, BX, BY, COLS * CELL, ROWS * CELL, 16);
        ctx.stroke();

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const x = BX + c * CELL + CELL / 2;
            const y = BY + r * CELL + CELL / 2;
            const v = board[r * COLS + c];
            ctx.fillStyle = '#070b16';
            ctx.beginPath(); ctx.arc(x, y, 25, 0, Math.PI * 2); ctx.fill();
            if (v) {
              const isWin = result && result.cells && result.cells.some(([rr, cc]) => rr === r && cc === c);
              const pulse = isWin ? 1 + Math.sin(time * 8) * 0.06 : 1;
              ctx.save();
              ctx.translate(x, y);
              ctx.scale(pulse, pulse);
              const col = v === 1 ? '#fbbf24' : '#fb7185';
              ctx.shadowColor = col;
              ctx.shadowBlur = isWin ? 24 : 10;
              const dg = ctx.createRadialGradient(-6, -7, 2, 0, 0, 26);
              dg.addColorStop(0, '#ffffff');
              dg.addColorStop(0.25, col);
              dg.addColorStop(1, v === 1 ? '#b45309' : '#9f1239');
              ctx.fillStyle = dg;
              ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fill();
              ctx.restore();
              if (lastCell && lastCell[0] === r && lastCell[1] === c) {
                ctx.strokeStyle = 'rgba(255,255,255,0.7)';
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.stroke();
              }
            }
          }
        }

        // column indicator
        if (state === 'player') {
          const cx = BX + hoverCol * CELL + CELL / 2;
          ctx.fillStyle = 'rgba(251,191,36,0.85)';
          ctx.beginPath();
          ctx.moveTo(cx - 9, BY - 16);
          ctx.lineTo(cx + 9, BY - 16);
          ctx.lineTo(cx, BY - 6);
          ctx.closePath();
          ctx.fill();
        }

        // status line
        ctx.textAlign = 'center';
        let msg = 'Drop a disc';
        if (state === 'ai') msg = 'CPU is plotting…';
        if (state === 'result') {
          if (result.p === 1) msg = 'Four in a row. You win!';
          else if (result.p === 2) msg = 'CPU got four. Rematch?';
          else msg = 'Board full. It is a draw.';
        }
        ctx.fillStyle = state === 'result' ? (result.p === 1 ? '#34d399' : result.p === 2 ? '#fb7185' : '#8b93ad') : '#8b93ad';
        ctx.font = '700 14px "Segoe UI", sans-serif';
        ctx.fillText(msg, W / 2, BY + ROWS * CELL + 32);
        ctx.textAlign = 'left';

        keys.end();
      });
    }
  });

  /* ============================================================
     HANGMAN
     ============================================================ */
  A.register({
    id: 'hangman',
    name: 'Hangman',
    emoji: '🪢',
    cat: 'Classics',
    blurb: 'Six wrong guesses and the stick figure is done for.',
    glow: '#fb7185',
    fmtBest: v => v + ' win streak',
    mount(root, api) {
      const WORDS = [
        ['elephant', 'ANIMAL'], ['giraffe', 'ANIMAL'], ['penguin', 'ANIMAL'], ['octopus', 'ANIMAL'],
        ['kangaroo', 'ANIMAL'], ['dolphin', 'ANIMAL'], ['butterfly', 'ANIMAL'], ['crocodile', 'ANIMAL'],
        ['pizza', 'FOOD'], ['sushi', 'FOOD'], ['banana', 'FOOD'], ['chocolate', 'FOOD'],
        ['pancake', 'FOOD'], ['avocado', 'FOOD'], ['spaghetti', 'FOOD'],
        ['guitar', 'MUSIC'], ['piano', 'MUSIC'], ['drums', 'MUSIC'], ['violin', 'MUSIC'],
        ['rocket', 'SPACE'], ['planet', 'SPACE'], ['galaxy', 'SPACE'], ['comet', 'SPACE'], ['telescope', 'SPACE'],
        ['castle', 'PLACES'], ['volcano', 'NATURE'], ['desert', 'NATURE'], ['island', 'NATURE'],
        ['rainbow', 'NATURE'], ['thunder', 'NATURE'],
        ['python', 'CODE'], ['javascript', 'CODE'], ['keyboard', 'CODE'], ['monitor', 'CODE'],
        ['wizard', 'FANTASY'], ['dragon', 'FANTASY'], ['potion', 'FANTASY'],
        ['soccer', 'SPORTS'], ['tennis', 'SPORTS'], ['skateboard', 'SPORTS'],
        ['pirate', 'RANDOM'], ['treasure', 'RANDOM'], ['shadow', 'RANDOM'],
        ['waffle', 'RANDOM'], ['banjo', 'RANDOM'], ['zombie', 'RANDOM']
      ];
      const ALPHA = 'abcdefghijklmnopqrstuvwxyz'.split('');
      const MAX_WRONG = 6;

      const wrap = A.el('div', 'hm-wrap');
      const cv = document.createElement('canvas');
      cv.className = 'hm-canvas';
      cv.width = 600;
      cv.height = 340;
      const hctx = cv.getContext('2d');
      hctx.scale(2, 2);
      const hintEl = A.el('div', 'hm-hint');
      const wordEl = A.el('div', 'hm-word');
      const statusEl = A.el('div', 'hm-status');
      const lettersEl = A.el('div', 'hm-letters');
      wrap.append(cv, hintEl, wordEl, statusEl, lettersEl);
      root.appendChild(wrap);

      let wordObj, guessed, wrong, state, streak, lastWord = '';

      function hud() {
        api.hud('Streak <b class="hud-score">' + streak + '</b> · Lives <b class="hud-lives">' + '♥'.repeat(MAX_WRONG - wrong) + '</b>');
      }

      function newWord() {
        let pick = A.pick(WORDS);
        let guard = 0;
        while (pick[0] === lastWord && guard++ < 20) pick = A.pick(WORDS);
        wordObj = pick;
        lastWord = pick[0];
        guessed = new Set();
        wrong = 0;
        state = 'playing';
        render();
      }

      function drawGallows() {
        hctx.clearRect(0, 0, 300, 170);
        hctx.lineCap = 'round';
        hctx.strokeStyle = 'rgba(255,255,255,0.45)';
        hctx.lineWidth = 4;
        hctx.beginPath(); hctx.moveTo(26, 152); hctx.lineTo(126, 152); hctx.stroke();
        hctx.beginPath(); hctx.moveTo(58, 152); hctx.lineTo(58, 18); hctx.stroke();
        hctx.beginPath(); hctx.moveTo(58, 18); hctx.lineTo(148, 18); hctx.stroke();
        hctx.lineWidth = 3;
        hctx.beginPath(); hctx.moveTo(148, 18); hctx.lineTo(148, 40); hctx.stroke();
        hctx.strokeStyle = '#fb7185';
        hctx.lineWidth = 3.5;
        if (wrong >= 1) { hctx.beginPath(); hctx.arc(148, 56, 15, 0, Math.PI * 2); hctx.stroke(); }
        if (wrong >= 2) { hctx.beginPath(); hctx.moveTo(148, 71); hctx.lineTo(148, 112); hctx.stroke(); }
        if (wrong >= 3) { hctx.beginPath(); hctx.moveTo(148, 82); hctx.lineTo(128, 100); hctx.stroke(); }
        if (wrong >= 4) { hctx.beginPath(); hctx.moveTo(148, 82); hctx.lineTo(168, 100); hctx.stroke(); }
        if (wrong >= 5) { hctx.beginPath(); hctx.moveTo(148, 112); hctx.lineTo(132, 136); hctx.stroke(); }
        if (wrong >= 6) { hctx.beginPath(); hctx.moveTo(148, 112); hctx.lineTo(164, 136); hctx.stroke(); }
        if (state === 'lost') {
          hctx.strokeStyle = '#fb7185';
          hctx.lineWidth = 2;
          hctx.beginPath(); hctx.moveTo(141, 52); hctx.lineTo(147, 58); hctx.moveTo(147, 52); hctx.lineTo(141, 58); hctx.stroke();
          hctx.beginPath(); hctx.moveTo(155, 52); hctx.lineTo(161, 58); hctx.moveTo(161, 52); hctx.lineTo(155, 58); hctx.stroke();
        }
      }

      function render() {
        hintEl.textContent = 'HINT · ' + wordObj[1];
        wordEl.textContent = wordObj[0].split('').map(ch => guessed.has(ch) ? ch : '_').join(' ');
        lettersEl.querySelectorAll('button').forEach(btn => {
          const l = btn.dataset.letter;
          btn.disabled = guessed.has(l) || state !== 'playing';
          btn.className = 'hm-letter' + (guessed.has(l) ? (wordObj[0].includes(l) ? ' correct' : ' wrong') : '');
        });
        if (state === 'playing') {
          statusEl.innerHTML = wrong ? '<span>' + wrong + ' / ' + MAX_WRONG + ' wrong</span>' : '<span>Pick a letter</span>';
        } else if (state === 'won') {
          statusEl.innerHTML = '<span>You got it! Streak ' + streak + ' 🔥</span>';
          const btn = A.el('button', 'btn small primary', 'Next word');
          btn.type = 'button';
          btn.addEventListener('click', newWord);
          statusEl.appendChild(btn);
        } else {
          statusEl.innerHTML = '<span>It was “' + wordObj[0] + '”.</span>';
          const btn = A.el('button', 'btn small primary', 'Next word');
          btn.type = 'button';
          btn.addEventListener('click', newWord);
          statusEl.appendChild(btn);
        }
        drawGallows();
        hud();
      }

      function guess(letter) {
        if (state !== 'playing' || guessed.has(letter)) return;
        guessed.add(letter);
        if (wordObj[0].includes(letter)) api.sfx('flip');
        else { wrong++; api.sfx('hit'); }
        if (wordObj[0].split('').every(ch => guessed.has(ch))) {
          state = 'won';
          streak++;
          api.submit(streak);
          api.sfx('win');
        } else if (wrong >= MAX_WRONG) {
          state = 'lost';
          streak = 0;
          api.sfx('lose');
        }
        render();
      }

      for (const l of ALPHA) {
        const btn = A.el('button', 'hm-letter', l.toUpperCase());
        btn.type = 'button';
        btn.dataset.letter = l;
        btn.addEventListener('click', () => guess(l));
        lettersEl.appendChild(btn);
      }

      api.onKey(e => {
        if (/^[a-zA-Z]$/.test(e.key)) guess(e.key.toLowerCase());
        else if (e.key === 'Enter' && state !== 'playing') newWord();
      });

      streak = 0;
      newWord();
    }
  });

  /* ============================================================
     BLACKJACK
     ============================================================ */
  A.register({
    id: 'blackjack',
    name: 'Blackjack',
    emoji: '🂡',
    cat: 'Classics',
    blurb: 'Hit, stand, or tempt fate. The house is patient.',
    glow: '#34d399',
    fmtBest: v => '$' + v,
    mount(root, api) {
      const W = 560, H = 380, CW = 62, CH = 88;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const SUITS = ['♠', '♥', '♦', '♣'];

      let deck, playerHand, dealerHand, bank, bet, state, message, msgColor, gen, time;

      const bar = A.el('div', 'mini-bar');
      const hitBtn = A.el('button', 'btn small', 'Hit');
      const standBtn = A.el('button', 'btn small', 'Stand');
      const dealBtn = A.el('button', 'btn small primary', 'Deal');
      hitBtn.type = standBtn.type = dealBtn.type = 'button';
      bar.append(hitBtn, standBtn, dealBtn);
      root.appendChild(bar);

      function newDeck() {
        const d = [];
        for (const s of SUITS) for (const r of ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']) d.push({ rank: r, suit: s });
        return A.shuffle(d);
      }

      function drawCard() {
        if (!deck.length) deck = newDeck();
        return deck.pop();
      }

      function handValue(hand) {
        let total = 0, aces = 0;
        for (const c of hand) {
          if (c.rank === 'A') { aces++; total += 11; }
          else if (['K', 'Q', 'J'].includes(c.rank)) total += 10;
          else total += Number(c.rank);
        }
        while (total > 21 && aces) { total -= 10; aces--; }
        return total;
      }

      function updateUI() {
        hitBtn.disabled = state !== 'player';
        standBtn.disabled = state !== 'player';
        dealBtn.disabled = state === 'player' || state === 'dealer';
        dealBtn.textContent = state === 'result' ? 'Next hand' : 'Deal';
        api.hud('Chips <b class="hud-score">$' + bank + '</b> · Bet <b>$' + bet + '</b>');
      }

      function init() {
        deck = newDeck();
        playerHand = [];
        dealerHand = [];
        bank = 100;
        bet = 10;
        state = 'ready';
        message = 'Blackjack pays 3:2 · dealer stands on 17';
        msgColor = '#8b93ad';
        gen = 0;
        time = 0;
        updateUI();
      }

      function deal() {
        if (state === 'player' || state === 'dealer') return;
        gen++;
        if (bank < 10) bank = 100;
        bet = Math.min(10, bank);
        if (deck.length < 16) deck = newDeck();
        playerHand = [drawCard(), drawCard()];
        dealerHand = [drawCard(), drawCard()];
        message = '';
        msgColor = '#8b93ad';
        api.sfx('flip');
        if (handValue(playerHand) === 21) {
          state = 'dealer';
          updateUI();
          dealerPlay();
        } else {
          state = 'player';
          updateUI();
        }
      }

      function hit() {
        if (state !== 'player') return;
        playerHand.push(drawCard());
        api.sfx('flip');
        if (handValue(playerHand) > 21) finish('bust');
        else updateUI();
      }

      function stand() {
        if (state !== 'player') return;
        dealerPlay();
      }

      function dealerPlay() {
        state = 'dealer';
        updateUI();
        const my = gen;
        const step = () => {
          if (my !== gen) return;
          if (handValue(dealerHand) < 17) {
            dealerHand.push(drawCard());
            api.sfx('flip');
            api.timeout(step, 600);
          } else {
            finish();
          }
        };
        api.timeout(step, 550);
      }

      function finish(reason) {
        const pv = handValue(playerHand), dv = handValue(dealerHand);
        const pBJ = playerHand.length === 2 && pv === 21;
        const dBJ = dealerHand.length === 2 && dv === 21;
        let outcome;
        if (reason === 'bust' || pv > 21) outcome = 'bust';
        else if (pBJ && !dBJ) outcome = 'blackjack';
        else if (dBJ && !pBJ) outcome = 'lose';
        else if (dv > 21 || pv > dv) outcome = 'win';
        else if (pv === dv) outcome = 'push';
        else outcome = 'lose';

        if (outcome === 'win') {
          bank += bet;
          message = 'YOU WIN  +$' + bet;
          msgColor = '#34d399';
          api.sfx('win');
        } else if (outcome === 'blackjack') {
          const pay = Math.round(bet * 1.5);
          bank += pay;
          message = 'BLACKJACK!  +$' + pay;
          msgColor = '#fbbf24';
          api.sfx('win');
        } else if (outcome === 'push') {
          message = 'PUSH  ·  bet returned';
          msgColor = '#8b93ad';
          api.sfx('move');
        } else {
          bank -= bet;
          message = (outcome === 'bust' ? 'BUST  ·  ' : 'DEALER WINS  ·  ') + '-$' + bet;
          msgColor = '#fb7185';
          api.sfx('lose');
        }
        state = 'result';
        api.submit(bank);
        updateUI();
      }

      hitBtn.addEventListener('click', hit);
      standBtn.addEventListener('click', stand);
      dealBtn.addEventListener('click', deal);
      api.onKey(e => {
        if (e.code === 'KeyH') hit();
        else if (e.code === 'KeyS') stand();
        else if (e.code === 'Space' && state !== 'player' && state !== 'dealer') deal();
      });

      function drawCardFace(card, x, y, faceDown) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#f8fafc';
        A.roundRect(ctx, x, y, CW, CH, 8);
        ctx.fill();
        ctx.restore();

        if (faceDown) {
          ctx.fillStyle = '#312e81';
          A.roundRect(ctx, x + 4, y + 4, CW - 8, CH - 8, 6);
          ctx.fill();
          ctx.strokeStyle = 'rgba(129,140,248,0.5)';
          ctx.lineWidth = 1;
          for (let k = 0; k < 5; k++) {
            ctx.beginPath();
            ctx.moveTo(x + 8, y + 12 + k * 15);
            ctx.lineTo(x + CW - 8, y + 2 + k * 15);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + 8, y + 2 + k * 15);
            ctx.lineTo(x + CW - 8, y + 12 + k * 15);
            ctx.stroke();
          }
          return;
        }

        const red = card.suit === '♥' || card.suit === '♦';
        ctx.fillStyle = red ? '#dc2626' : '#0f172a';
        ctx.font = '800 20px "Segoe UI", sans-serif';
        ctx.fillText(card.rank, x + 7, y + 24);
        ctx.font = '17px "Segoe UI", sans-serif';
        ctx.fillText(card.suit, x + 7, y + 44);
        ctx.font = '700 30px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(card.suit, x + CW / 2, y + CH - 12);
        ctx.textAlign = 'left';
      }

      function handLayout(hand, baseY) {
        const spacing = hand.length > 1 ? Math.min(40, (W - 120 - CW) / (hand.length - 1)) : 0;
        const total = CW + (hand.length - 1) * spacing;
        const x0 = (W - total) / 2;
        return hand.map((c, i) => ({ c, x: x0 + i * spacing, y: baseY }));
      }

      init();

      api.loop(dt => {
        time += dt;

        /* ---------- draw ---------- */
        const bg = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 520);
        bg.addColorStop(0, '#0f3b2c');
        bg.addColorStop(1, '#04140e');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(52,211,153,0.10)';
        ctx.lineWidth = 1;
        for (let x = 20; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 20; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

        ctx.strokeStyle = 'rgba(52,211,153,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(W / 2, H + 60, W * 0.62, 150, 0, Math.PI, Math.PI * 2);
        ctx.stroke();

        ctx.font = '800 12px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(52,211,153,0.65)';
        ctx.fillText('DEALER', 24, 32);
        ctx.fillText('YOU', 24, 226);

        const dVal = handValue(dealerHand);
        const pVal = handValue(playerHand);
        const hideDealer = state === 'player';
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '700 13px "Segoe UI", sans-serif';
        if (dealerHand.length) ctx.fillText(hideDealer ? '?' : String(dVal), W - 24, 32);
        if (playerHand.length) {
          ctx.fillStyle = pVal > 21 ? '#fb7185' : 'rgba(255,255,255,0.6)';
          ctx.fillText(String(pVal), W - 24, 226);
        }
        ctx.textAlign = 'left';

        handLayout(dealerHand, 46).forEach((k, i) => drawCardFace(k.c, k.x, k.y, hideDealer && i === 1));
        handLayout(playerHand, 240).forEach(k => drawCardFace(k.c, k.x, k.y, false));

        if (message) {
          ctx.textAlign = 'center';
          ctx.fillStyle = msgColor;
          ctx.font = '800 17px "Segoe UI", sans-serif';
          ctx.fillText(message, W / 2, 358);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     HIGHER / LOWER
     ============================================================ */
  A.register({
    id: 'higher-lower',
    name: 'Higher / Lower',
    emoji: '🃏',
    cat: 'Classics',
    blurb: 'Call the next card. One bad guess ends the run.',
    glow: '#22d3ee',
    fmtBest: v => v + ' streak',
    mount(root, api) {
      const W = 480, H = 400;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const SUITS = ['♠', '♥', '♦', '♣'];
      const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
      const lowerBtn = { x: 40, y: 286, w: 180, h: 62 };
      const higherBtn = { x: 260, y: 286, w: 180, h: 62 };

      let deck, current, nextCard, streak, state, result, resultT, gen, time, newBest;

      function hud() {
        api.hud('Streak <b class="hud-score">' + streak + '</b> · Call it right');
      }

      function newDeck() {
        const d = [];
        for (const s of SUITS) for (const r of RANKS) d.push({ rank: r, suit: s });
        return A.shuffle(d);
      }

      function drawCard() {
        if (deck.length < 2) deck = newDeck();
        return deck.pop();
      }

      function value(c) {
        if (c.rank === 'A') return 14;
        if (c.rank === 'K') return 13;
        if (c.rank === 'Q') return 12;
        if (c.rank === 'J') return 11;
        return Number(c.rank);
      }

      function reset() {
        gen++;
        deck = newDeck();
        current = drawCard();
        nextCard = drawCard();
        streak = 0;
        state = 'ready';
        result = '';
        resultT = 0;
        time = 0;
        newBest = false;
        hud();
      }

      function guess(dir) {
        if (state === 'ready') { state = 'guess'; return; }
        if (state === 'over') { reset(); return; }
        if (state !== 'guess') return;

        const cv = value(current), nv = value(nextCard);
        if (nv === cv) {
          result = 'TIE · go again';
          resultT = 0.8;
          state = 'reveal';
          api.sfx('move');
          const my = gen;
          api.timeout(() => {
            if (my !== gen) return;
            nextCard = drawCard();
            state = 'guess';
            resultT = 0;
          }, 800);
          return;
        }
        const correct = dir === 'higher' ? nv > cv : nv < cv;
        state = 'reveal';
        resultT = 0.8;
        const my = gen;
        if (correct) {
          streak++;
          result = 'CORRECT!';
          api.sfx('coin');
          hud();
          api.timeout(() => {
            if (my !== gen) return;
            current = nextCard;
            nextCard = drawCard();
            state = 'guess';
            resultT = 0;
          }, 750);
        } else {
          result = 'WRONG · ' + (dir === 'higher' ? 'it was lower' : 'it was higher');
          api.sfx('lose');
          api.timeout(() => {
            if (my !== gen) return;
            state = 'over';
            newBest = api.submit(streak);
          }, 750);
        }
      }

      api.pointer(view, {
        down: p => {
          if (state === 'ready') { state = 'guess'; return; }
          if (state === 'over') { reset(); return; }
          const inRect = r => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
          if (inRect(lowerBtn)) guess('lower');
          else if (inRect(higherBtn)) guess('higher');
        }
      });

      reset();

      function drawFace(c, x, y, w, h, faceDown) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = '#f8fafc';
        A.roundRect(ctx, x, y, w, h, 10);
        ctx.fill();
        ctx.restore();
        if (faceDown) {
          ctx.fillStyle = '#312e81';
          A.roundRect(ctx, x + 5, y + 5, w - 10, h - 10, 7);
          ctx.fill();
          ctx.strokeStyle = 'rgba(129,140,248,0.45)';
          ctx.lineWidth = 1;
          for (let k = 0; k < 8; k++) {
            ctx.beginPath();
            ctx.moveTo(x + 10, y + 14 + k * 16);
            ctx.lineTo(x + w - 10, y + 4 + k * 16);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + 10, y + 4 + k * 16);
            ctx.lineTo(x + w - 10, y + 14 + k * 16);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(199,210,254,0.9)';
          ctx.font = '900 34px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('?', x + w / 2, y + h / 2 + 12);
          ctx.textAlign = 'left';
          return;
        }
        const red = c.suit === '♥' || c.suit === '♦';
        ctx.fillStyle = red ? '#dc2626' : '#0f172a';
        ctx.font = '800 26px "Segoe UI", sans-serif';
        ctx.fillText(c.rank, x + 10, y + 32);
        ctx.font = '22px "Segoe UI", sans-serif';
        ctx.fillText(c.suit, x + 10, y + 56);
        ctx.font = '700 54px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(c.suit, x + w / 2, y + h - 16);
        ctx.textAlign = 'left';
      }

      api.loop(dt => {
        time += dt;
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();
        if (state === 'guess' || state === 'ready') {
          if (keys.hit('ArrowUp') || keys.hit('ArrowRight')) guess('higher');
          if (keys.hit('ArrowDown') || keys.hit('ArrowLeft')) guess('lower');
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0c1220');
        bg.addColorStop(1, '#06080f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        A.roundRect(ctx, 30, 40, W - 60, 210, 20);
        ctx.fill();

        drawFace(current, 76, 64, 118, 162, false);
        drawFace(nextCard, 286, 64, 118, 162, state === 'guess' || state === 'ready');

        ctx.fillStyle = 'rgba(139,147,173,0.75)';
        ctx.font = '800 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('NEXT CARD', 345, 250);

        const drawBtn = (r, label, color, glow) => {
          const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
          g.addColorStop(0, color);
          g.addColorStop(1, 'rgba(0,0,0,0.35)');
          ctx.save();
          ctx.shadowColor = glow;
          ctx.shadowBlur = 16;
          ctx.fillStyle = g;
          A.roundRect(ctx, r.x, r.y, r.w, r.h, 14);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = '#081018';
          ctx.font = '900 20px "Segoe UI", sans-serif';
          ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 7);
        };
        drawBtn(lowerBtn, '▼ LOWER', '#22d3ee', 'rgba(34,211,238,0.5)');
        drawBtn(higherBtn, '▲ HIGHER', '#f472b6', 'rgba(244,114,182,0.5)');

        if (resultT > 0 && result) {
          ctx.fillStyle = result.startsWith('WRONG') ? '#fb7185' : result.startsWith('TIE') ? '#fbbf24' : '#34d399';
          ctx.font = '900 20px "Segoe UI", sans-serif';
          ctx.fillText(result, W / 2, 386);
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,8,15,0.6)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#e0f2fe';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText('HIGHER / LOWER', W / 2, H / 2 - 20);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Will the next card be higher or lower?', W / 2, H / 2 + 14);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to start', W / 2, H / 2 + 50);
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,8,15,0.7)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText('RUN OVER', W / 2, H / 2 - 26);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 26px "Segoe UI", sans-serif';
          ctx.fillText('Streak  ' + streak, W / 2, H / 2 + 14);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 44);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap or press Space to play again', W / 2, H / 2 + 80);
        }

        ctx.textAlign = 'left';
        keys.end();
      });
    }
  });
})();
