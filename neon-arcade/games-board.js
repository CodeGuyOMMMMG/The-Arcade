/* NEON ARCADE — board games */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     REVERSI
     ============================================================ */
  A.register({
    id: 'reversi',
    name: 'Reversi',
    emoji: '⚫',
    cat: 'Classics',
    blurb: 'Flip discs, own corners, crush the CPU.',
    glow: '#34d399',
    fmtBest: v => v + ' win streak',
    mount(root, api) {
      const W = 440, H = 440, CELL = 48, BX = 28, BY = 28;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
      const WEIGHTS = [
        [120, -20, 20, 5, 5, 20, -20, 120],
        [-20, -40, -5, -5, -5, -5, -40, -20],
        [20, -5, 15, 3, 3, 15, -5, 20],
        [5, -5, 3, 3, 3, 3, -5, 5],
        [5, -5, 3, 3, 3, 3, -5, 5],
        [20, -5, 15, 3, 3, 15, -5, 20],
        [-20, -40, -5, -5, -5, -5, -40, -20],
        [120, -20, 20, 5, 5, 20, -20, 120]
      ];

      let board, current, state, gen, wins, losses, draws, streak, lastMove, message, time;

      function hud() {
        const p = count(1), a = count(2);
        let msg = current === 1 ? 'Your move' : 'CPU thinking…';
        if (state === 'result') msg = message;
        api.hud('You <b class="hud-score">' + p + '</b> · CPU <b>' + a + '</b> · ' + msg);
      }

      function count(player) {
        let n = 0;
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (board[r][c] === player) n++;
        return n;
      }

      function countOn(b, player) {
        let n = 0;
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c] === player) n++;
        return n;
      }

      function flipsFor(b, r, c, player) {
        if (b[r][c]) return [];
        const opp = 3 - player;
        const out = [];
        for (const [dr, dc] of DIRS) {
          const line = [];
          let rr = r + dr, cc = c + dc;
          while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr][cc] === opp) {
            line.push([rr, cc]);
            rr += dr; cc += dc;
          }
          if (line.length && rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr][cc] === player) out.push(...line);
        }
        return out;
      }

      function legalMoves(b, player) {
        const out = [];
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          const flips = flipsFor(b, r, c, player);
          if (flips.length) out.push({ r, c, flips });
        }
        return out;
      }

      function place(b, m, player) {
        b[m.r][m.c] = player;
        for (const [r, c] of m.flips) b[r][c] = player;
      }

      function placeCopy(b, m, player) {
        const nb = b.map(row => row.slice());
        place(nb, m, player);
        return nb;
      }

      function evalBoard(b) {
        let s = 0;
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          if (b[r][c] === 2) s += WEIGHTS[r][c];
          else if (b[r][c] === 1) s -= WEIGHTS[r][c];
        }
        s += (legalMoves(b, 2).length - legalMoves(b, 1).length) * 4;
        return s;
      }

      function minimax(b, depth, turn, alpha, beta) {
        const moves = legalMoves(b, turn);
        if (!moves.length) {
          if (!legalMoves(b, 3 - turn).length) return countOn(b, 2) - countOn(b, 1);
          return minimax(b, depth, 3 - turn, alpha, beta);
        }
        if (depth === 0) return evalBoard(b);
        if (turn === 2) {
          let v = -Infinity;
          for (const m of moves) {
            v = Math.max(v, minimax(placeCopy(b, m, 2), depth - 1, 1, alpha, beta));
            alpha = Math.max(alpha, v);
            if (alpha >= beta) break;
          }
          return v;
        }
        let v = Infinity;
        for (const m of moves) {
          v = Math.min(v, minimax(placeCopy(b, m, 1), depth - 1, 2, alpha, beta));
          beta = Math.min(beta, v);
          if (alpha >= beta) break;
        }
        return v;
      }

      function reset() {
        gen++;
        board = Array.from({ length: 8 }, () => Array(8).fill(0));
        board[3][3] = 2; board[4][4] = 2;
        board[3][4] = 1; board[4][3] = 1;
        current = 1;
        state = 'player';
        lastMove = null;
        message = '';
        time = 0;
        hud();
      }

      function finish() {
        const p = count(1), a = count(2);
        if (p > a) {
          wins++; streak++;
          api.submit(streak);
          message = 'You win ' + p + '–' + a;
          api.sfx('win');
        } else if (a > p) {
          losses++; streak = 0;
          message = 'CPU wins ' + a + '–' + p;
          api.sfx('lose');
        } else {
          draws++; streak = 0;
          message = 'Draw ' + p + '–' + a;
          api.sfx('move');
        }
        state = 'result';
        hud();
      }

      function nextTurn() {
        const pm = legalMoves(board, 1).length;
        const am = legalMoves(board, 2).length;
        if (!pm && !am) { finish(); return; }
        if (current === 2) {
          if (am) { state = 'ai'; aiTurn(); }
          else { current = 1; state = 'player'; message = 'CPU passes'; }
        } else {
          if (pm) state = 'player';
          else { current = 2; state = 'ai'; aiTurn(); message = 'You pass'; }
        }
        hud();
      }

      function aiTurn() {
        const my = gen;
        api.timeout(() => {
          if (my !== gen || state !== 'ai') return;
          const moves = legalMoves(board, 2);
          if (!moves.length) { current = 1; nextTurn(); return; }
          let best = moves[0], bestScore = -Infinity;
          for (const m of moves) {
            const s = minimax(placeCopy(board, m, 2), 3, 1, -Infinity, Infinity);
            if (s > bestScore) { bestScore = s; best = m; }
          }
          place(board, best, 2);
          lastMove = { r: best.r, c: best.c };
          api.sfx('drop');
          current = 1;
          hud();
          nextTurn();
        }, 430);
      }

      api.pointer(view, {
        down: p => {
          if (state === 'result') { reset(); return; }
          if (state !== 'player') return;
          const c = Math.floor((p.x - BX) / CELL);
          const r = Math.floor((p.y - BY) / CELL);
          if (r < 0 || r > 7 || c < 0 || c > 7) return;
          const moves = legalMoves(board, 1);
          const m = moves.find(x => x.r === r && x.c === c);
          if (!m) { api.sfx('move'); return; }
          place(board, m, 1);
          lastMove = { r, c };
          api.sfx('flip');
          current = 2;
          message = '';
          hud();
          nextTurn();
        }
      });

      function discAt(x, y, player, scale) {
        const col = player === 1 ? ['#f8fafc', '#64748b'] : ['#fbbf24', '#92400e'];
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale || 1, scale || 1);
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        const g = ctx.createRadialGradient(-5, -6, 2, 0, 0, 18);
        g.addColorStop(0, col[0]);
        g.addColorStop(1, col[1]);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      wins = 0; losses = 0; draws = 0; streak = 0; gen = 0;
      reset();

      api.loop(dt => {
        time += dt;
        if (state === 'result' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0d1a16');
        bg.addColorStop(1, '#060a08');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = '#14532d';
        A.roundRect(ctx, BX - 8, BY - 8, 8 * CELL + 16, 8 * CELL + 16, 14);
        ctx.fill();
        ctx.strokeStyle = 'rgba(74,222,128,0.3)';
        ctx.lineWidth = 1.5;
        A.roundRect(ctx, BX - 8, BY - 8, 8 * CELL + 16, 8 * CELL + 16, 14);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 8; i++) {
          ctx.beginPath(); ctx.moveTo(BX + i * CELL, BY); ctx.lineTo(BX + i * CELL, BY + 8 * CELL); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(BX, BY + i * CELL); ctx.lineTo(BX + 8 * CELL, BY + i * CELL); ctx.stroke();
        }

        const moves = state === 'player' ? legalMoves(board, 1) : [];
        for (const m of moves) {
          ctx.fillStyle = 'rgba(74,222,128,0.35)';
          ctx.beginPath();
          ctx.arc(BX + m.c * CELL + CELL / 2, BY + m.r * CELL + CELL / 2, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          if (!board[r][c]) continue;
          discAt(BX + c * CELL + CELL / 2, BY + r * CELL + CELL / 2, board[r][c], 1);
        }
        if (lastMove) {
          ctx.strokeStyle = 'rgba(34,211,238,0.8)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(BX + lastMove.c * CELL + CELL / 2, BY + lastMove.r * CELL + CELL / 2, 21, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (state === 'result') {
          ctx.fillStyle = 'rgba(5,10,7,0.76)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          const p = count(1), a = count(2);
          ctx.fillStyle = p > a ? '#34d399' : p < a ? '#fb7185' : '#fbbf24';
          ctx.font = '900 36px "Segoe UI", sans-serif';
          ctx.fillText(message, W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText('You ' + p + '  ·  CPU ' + a, W / 2, H / 2 + 12);
          if (streak > 0) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('Win streak ' + streak, W / 2, H / 2 + 42);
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
     BATTLESHIP
     ============================================================ */
  A.register({
    id: 'battleship',
    name: 'Battleship',
    emoji: '🚢',
    cat: 'Classics',
    blurb: 'Hunt the hidden fleet before yours goes down.',
    glow: '#38bdf8',
    fmtBest: v => v + ' win streak',
    mount(root, api) {
      const W = 560, H = 390, CELL = 30, N = 8;
      const BY = 66, LX = 20, RX = 300;
      const SHIPS = [4, 3, 3, 2];
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let playerFleet, enemyFleet, playerShots, aiShots, aiTargets;
      let state, gen, wins, losses, streak, message, result, hover, time;

      function hud() {
        const enemyLeft = enemyFleet ? enemyFleet.ships.filter(s => s.hits.size < s.cells.length).length : 4;
        const mineLeft = playerFleet ? playerFleet.ships.filter(s => s.hits.size < s.cells.length).length : 4;
        const turn = state === 'player' ? 'Your turn' : state === 'ai' ? 'CPU firing…' : state === 'ready' ? 'Tap the enemy waters to fire' : message;
        api.hud('Enemy ships <b class="hud-score">' + enemyLeft + '</b> · Your ships <b>' + mineLeft + '</b> · ' + turn);
      }

      function makeFleet() {
        const board = Array(N * N).fill(null);
        const ships = [];
        for (let n = 0; n < SHIPS.length; n++) {
          const len = SHIPS[n];
          let ok = false, guard = 0;
          while (!ok && guard++ < 600) {
            const horiz = Math.random() < 0.5;
            const r = A.randInt(0, N - 1), c = A.randInt(0, N - 1);
            const cells = [];
            for (let k = 0; k < len; k++) {
              const rr = r + (horiz ? 0 : k), cc = c + (horiz ? k : 0);
              if (rr >= N || cc >= N || board[rr * N + cc] != null) break;
              cells.push(rr * N + cc);
            }
            if (cells.length === len) {
              const id = ships.length;
              for (const x of cells) board[x] = id;
              ships.push({ cells, hits: new Set() });
              ok = true;
            }
          }
        }
        return { board, ships };
      }

      function reset() {
        gen++;
        playerFleet = makeFleet();
        enemyFleet = makeFleet();
        playerShots = new Set();
        aiShots = new Set();
        aiTargets = [];
        state = 'ready';
        message = '';
        result = null;
        hover = null;
        time = 0;
        hud();
      }

      function playerShoot(cell) {
        if ((state !== 'player' && state !== 'ready') || playerShots.has(cell)) return;
        if (state === 'ready') state = 'player';
        playerShots.add(cell);
        const shipId = enemyFleet.board[cell];
        if (shipId != null) {
          enemyFleet.ships[shipId].hits.add(cell);
          api.sfx('boom');
          if (enemyFleet.ships[shipId].hits.size === enemyFleet.ships[shipId].cells.length) api.sfx('coin');
        } else api.sfx('splash');
        hud();

        if (enemyFleet.ships.every(s => s.hits.size === s.cells.length)) {
          state = 'result';
          result = 'win';
          wins++; streak++;
          api.submit(streak);
          message = 'FLEET DESTROYED!';
          api.sfx('win');
          hud();
          return;
        }
        state = 'ai';
        hud();
        const my = gen;
        api.timeout(() => { if (my === gen && state === 'ai') aiShoot(); }, 480);
      }

      function aiShoot() {
        let cell = null;
        while (aiTargets.length) {
          const t = aiTargets.pop();
          if (!aiShots.has(t)) { cell = t; break; }
        }
        if (cell == null) {
          const free = [];
          for (let i = 0; i < N * N; i++) if (!aiShots.has(i)) free.push(i);
          if (!free.length) return;
          cell = A.pick(free);
        }
        aiShots.add(cell);
        const shipId = playerFleet.board[cell];
        if (shipId != null) {
          playerFleet.ships[shipId].hits.add(cell);
          const r = Math.floor(cell / N), c = cell % N;
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const rr = r + dr, cc = c + dc;
            if (rr >= 0 && rr < N && cc >= 0 && cc < N) aiTargets.push(rr * N + cc);
          }
          api.sfx('boom');
        } else api.sfx('splash');

        if (playerFleet.ships.every(s => s.hits.size === s.cells.length)) {
          state = 'result';
          result = 'lose';
          losses++; streak = 0;
          message = 'YOUR FLEET IS GONE';
          api.sfx('lose');
        } else {
          state = 'player';
        }
        hud();
      }

      api.pointer(view, {
        down: p => {
          if (state === 'result') { reset(); return; }
          if (p.x < RX || p.x > RX + N * CELL || p.y < BY || p.y > BY + N * CELL) return;
          const c = Math.floor((p.x - RX) / CELL), r = Math.floor((p.y - BY) / CELL);
          playerShoot(r * N + c);
        },
        move: p => {
          if (p.x >= RX && p.x <= RX + N * CELL && p.y >= BY && p.y <= BY + N * CELL) {
            hover = Math.floor((p.y - BY) / CELL) * N + Math.floor((p.x - RX) / CELL);
          } else hover = null;
        }
      });

      function drawBoard(x0, board, shots, showShips, isEnemy) {
        ctx.fillStyle = 'rgba(8,30,52,0.75)';
        A.roundRect(ctx, x0 - 6, BY - 6, N * CELL + 12, N * CELL + 12, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56,189,248,0.3)';
        ctx.lineWidth = 1.5;
        A.roundRect(ctx, x0 - 6, BY - 6, N * CELL + 12, N * CELL + 12, 12);
        ctx.stroke();

        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const i = r * N + c;
          const x = x0 + c * CELL, y = BY + r * CELL;
          const shot = shots.has(i);
          if (showShips && board[i] != null) {
            ctx.fillStyle = 'rgba(148,163,184,0.5)';
            ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
          }
          if (isEnemy && hover === i && !shot && state === 'player') {
            ctx.fillStyle = 'rgba(56,189,248,0.18)';
            ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
          }
          ctx.strokeStyle = 'rgba(56,189,248,0.14)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, CELL, CELL);
          if (shot) {
            if (board[i] != null) {
              ctx.strokeStyle = '#fb7185';
              ctx.lineWidth = 2.5;
              const pad = 8;
              ctx.beginPath(); ctx.moveTo(x + pad, y + pad); ctx.lineTo(x + CELL - pad, y + CELL - pad); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(x + CELL - pad, y + pad); ctx.lineTo(x + pad, y + CELL - pad); ctx.stroke();
            } else {
              ctx.fillStyle = 'rgba(148,163,184,0.55)';
              ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2, 3.5, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
      }

      wins = 0; losses = 0; streak = 0; gen = 0;
      reset();

      api.loop(dt => {
        time += dt;
        if (state === 'result' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#071426');
        bg.addColorStop(1, '#04080f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // radar rings
        ctx.strokeStyle = 'rgba(56,189,248,0.06)';
        for (let r = 60; r < 400; r += 60) { ctx.beginPath(); ctx.arc(W / 2, BY + N * CELL / 2, r, 0, Math.PI * 2); ctx.stroke(); }

        ctx.textAlign = 'center';
        ctx.font = '800 11px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,0.85)';
        ctx.fillText('YOUR FLEET', LX + N * CELL / 2, BY - 16);
        ctx.fillStyle = 'rgba(251,113,133,0.9)';
        ctx.fillText('ENEMY WATERS', RX + N * CELL / 2, BY - 16);
        ctx.textAlign = 'left';

        drawBoard(LX, playerFleet.board, aiShots, true, false);
        drawBoard(RX, enemyFleet.board, playerShots, state === 'result', true);

        if (state === 'result') {
          ctx.fillStyle = 'rgba(4,8,15,0.76)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = result === 'win' ? '#34d399' : '#fb7185';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText(message, W / 2, H / 2 - 20);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText(result === 'win' ? 'Admiral material.' : 'The sea remembers.', W / 2, H / 2 + 16);
          if (result === 'win' && streak > 0) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 14px "Segoe UI", sans-serif';
            ctx.fillText('Win streak ' + streak, W / 2, H / 2 + 44);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to play again', W / 2, H / 2 + 80);
          ctx.textAlign = 'left';
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(4,8,15,0.62)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#7dd3fc';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('BATTLESHIP', W / 2, H / 2 - 24);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Sink the hidden fleet. Stay afloat.', W / 2, H / 2 + 10);
          ctx.fillStyle = '#38bdf8';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap the enemy waters to fire', W / 2, H / 2 + 46);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });
})();
