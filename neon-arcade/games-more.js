/* NEON ARCADE — more classics: checkers, pyramid solitaire, word search */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     CHECKERS
     ============================================================ */
  A.register({
    id: 'checkers',
    name: 'Checkers',
    emoji: '⚫',
    cat: 'Classics',
    blurb: 'Jump, king up, and outthink the CPU.',
    glow: '#f87171',
    fmtBest: v => v + ' win streak',
    mount(root, api) {
      const W = 480, H = 480, CELL = 56, BX = 16, BY = 16;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const ALL = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
      const sideOf = p => (p === 1 || p === 3) ? 1 : (p === 2 || p === 4) ? 2 : 0;
      const isKing = p => p === 3 || p === 4;

      let board, state, selected, dests, gen, wins, losses, streak, result, time;

      function hud() {
        const red = board.filter(p => sideOf(p) === 1).length;
        const black = board.filter(p => sideOf(p) === 2).length;
        api.hud('You <b class="hud-score">' + red + '</b> · CPU <b>' + black + '</b> · ' + (state === 'player' ? 'Your turn' : state === 'ai' ? 'CPU thinking…' : result === 'win' ? 'You win!' : result === 'lose' ? 'CPU wins' : 'Draw'));
      }

      function dirsFor(piece) {
        if (isKing(piece)) return ALL;
        return sideOf(piece) === 1 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
      }

      function captureSteps(b, i, piece) {
        const r = Math.floor(i / 8), c = i % 8;
        const out = [];
        for (const [dr, dc] of dirsFor(piece)) {
          const nr = r + dr, nc = c + dc, lr = r + 2 * dr, lc = c + 2 * dc;
          if (!inB(lr, lc)) continue;
          const j = nr * 8 + nc, l = lr * 8 + lc;
          if (b[j] && sideOf(b[j]) !== sideOf(piece) && !b[l]) out.push({ from: i, to: l, jump: j });
        }
        return out;
      }

      function simpleSteps(b, i, piece) {
        const r = Math.floor(i / 8), c = i % 8;
        const out = [];
        for (const [dr, dc] of dirsFor(piece)) {
          const nr = r + dr, nc = c + dc;
          if (!inB(nr, nc)) continue;
          const j = nr * 8 + nc;
          if (!b[j]) out.push({ from: i, to: j, jump: -1 });
        }
        return out;
      }

      function stepsForSide(b, side) {
        const caps = [], simple = [];
        for (let i = 0; i < 64; i++) {
          if (!b[i] || sideOf(b[i]) !== side) continue;
          caps.push(...captureSteps(b, i, b[i]));
          simple.push(...simpleSteps(b, i, b[i]));
        }
        return caps.length ? caps : simple;
      }

      function chainsFrom(b, i, start, captured, path) {
        const piece = b[i];
        const steps = captureSteps(b, i, piece).filter(s => !captured.includes(s.jump));
        if (!steps.length) {
          return path.length ? [{ from: start, path: path.slice(), captured: captured.slice() }] : [];
        }
        let out = [];
        for (const s of steps) {
          const nb = b.slice();
          nb[i] = 0;
          nb[s.jump] = 0;
          nb[s.to] = piece;
          out = out.concat(chainsFrom(nb, s.to, start, [...captured, s.jump], [...path, s.to]));
        }
        return out;
      }

      function fullMoves(b, side) {
        const chains = [];
        for (let i = 0; i < 64; i++) {
          if (!b[i] || sideOf(b[i]) !== side) continue;
          chains.push(...chainsFrom(b, i, i, [], []));
        }
        if (chains.length) return chains;
        const simple = [];
        for (let i = 0; i < 64; i++) {
          if (!b[i] || sideOf(b[i]) !== side) continue;
          for (const s of simpleSteps(b, i, b[i])) simple.push({ from: i, path: [s.to], captured: [] });
        }
        return simple;
      }

      function applyChain(b, move) {
        const nb = b.slice();
        const piece = nb[move.from];
        let pos = move.from;
        for (let k = 0; k < move.path.length; k++) {
          if (move.captured[k] != null) nb[move.captured[k]] = 0;
          nb[pos] = 0;
          pos = move.path[k];
          nb[pos] = piece;
        }
        if (piece === 1 && Math.floor(pos / 8) === 0) nb[pos] = 3;
        if (piece === 2 && Math.floor(pos / 8) === 7) nb[pos] = 4;
        return nb;
      }

      function evalBoard(b) {
        let s = 0;
        for (let i = 0; i < 64; i++) {
          const p = b[i];
          if (!p) continue;
          const side = sideOf(p);
          const row = Math.floor(i / 8);
          const val = (isKing(p) ? 1.9 : 1) + (side === 2 ? row * 0.04 : (7 - row) * 0.04);
          s += side === 2 ? val : -val;
        }
        return s;
      }

      function minimax(b, side, depth, alpha, beta) {
        const moves = fullMoves(b, side);
        if (!moves.length) return side === 2 ? -9000 - depth : 9000 + depth;
        if (depth === 0) return evalBoard(b);
        if (side === 2) {
          let v = -Infinity;
          for (const m of moves) {
            v = Math.max(v, minimax(applyChain(b, m), 1, depth - 1, alpha, beta));
            alpha = Math.max(alpha, v);
            if (alpha >= beta) break;
          }
          return v;
        }
        let v = Infinity;
        for (const m of moves) {
          v = Math.min(v, minimax(applyChain(b, m), 2, depth - 1, alpha, beta));
          beta = Math.min(beta, v);
          if (alpha >= beta) break;
        }
        return v;
      }

      function reset() {
        gen++;
        board = Array(64).fill(0);
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          if ((r + c) % 2 !== 1) continue;
          if (r < 3) board[r * 8 + c] = 2;
          if (r > 4) board[r * 8 + c] = 1;
        }
        state = 'player';
        selected = null;
        dests = [];
        result = null;
        time = 0;
        hud();
      }

      function checkEnd() {
        const pm = fullMoves(board, 1).length;
        const am = fullMoves(board, 2).length;
        if (pm && am) return false;
        state = 'result';
        if (!am && pm) { result = 'win'; wins++; streak++; api.submit(streak); api.sfx('win'); }
        else if (!pm && am) { result = 'lose'; losses++; streak = 0; api.sfx('lose'); }
        else { result = 'draw'; streak = 0; api.sfx('move'); }
        hud();
        return true;
      }

      function aiTurn() {
        const my = gen;
        state = 'ai';
        hud();
        api.timeout(() => {
          if (my !== gen || state !== 'ai') return;
          const moves = fullMoves(board, 2);
          if (!moves.length) { checkEnd(); return; }
          let best = moves[0], bestS = -Infinity;
          for (const m of moves) {
            const s = minimax(applyChain(board, m), 1, 3, -Infinity, Infinity);
            if (s > bestS) { bestS = s; best = m; }
          }
          board = applyChain(board, best);
          api.sfx('drop');
          if (checkEnd()) return;
          state = 'player';
          selected = null;
          dests = [];
          hud();
        }, 430);
      }

      function playerStep(step) {
        const piece = board[step.from];
        board[step.to] = piece;
        board[step.from] = 0;
        if (step.jump >= 0) board[step.jump] = 0;
        let promoted = false;
        if (board[step.to] === 1 && Math.floor(step.to / 8) === 0) { board[step.to] = 3; promoted = true; }
        api.sfx(step.jump >= 0 ? 'bonk' : 'move');
        selected = null;
        dests = [];
        if (step.jump >= 0 && !promoted) {
          const more = captureSteps(board, step.to, board[step.to]);
          if (more.length) {
            selected = step.to;
            dests = more;
            hud();
            return;
          }
        }
        if (checkEnd()) return;
        aiTurn();
      }

      api.pointer(view, {
        down: p => {
          if (state === 'result') { reset(); return; }
          if (state !== 'player') return;
          const c = Math.floor((p.x - BX) / CELL);
          const r = Math.floor((p.y - BY) / CELL);
          if (!inB(r, c)) return;
          const i = r * 8 + c;
          const step = dests.find(d => d.to === i);
          if (step) { playerStep(step); return; }
          if (sideOf(board[i]) === 1) {
            const all = stepsForSide(board, 1);
            dests = all.filter(d => d.from === i);
            selected = dests.length ? i : null;
            api.sfx('click');
          } else {
            selected = null;
            dests = [];
          }
        }
      });

      wins = 0; losses = 0; streak = 0; gen = 0;
      reset();

      function drawPiece(x, y, p) {
        const red = sideOf(p) === 1;
        const king = isKing(p);
        ctx.save();
        ctx.shadowColor = red ? 'rgba(248,113,113,0.7)' : 'rgba(148,163,184,0.5)';
        ctx.shadowBlur = 10;
        const g = ctx.createRadialGradient(x - 5, y - 6, 2, x, y, 22);
        if (red) { g.addColorStop(0, '#fecaca'); g.addColorStop(0.45, '#ef4444'); g.addColorStop(1, '#7f1d1d'); }
        else { g.addColorStop(0, '#e2e8f0'); g.addColorStop(0.45, '#334155'); g.addColorStop(1, '#0b1220'); }
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, 21, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = red ? 'rgba(127,29,29,0.8)' : 'rgba(2,6,23,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 21, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.stroke();
        if (king) {
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 18px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('♛', x, y + 6);
          ctx.textAlign = 'left';
        }
      }

      api.loop(dt => {
        time += dt;
        if (state === 'result' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1a120e');
        bg.addColorStop(1, '#080503');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          const x = BX + c * CELL, y = BY + r * CELL;
          ctx.fillStyle = (r + c) % 2 ? '#3b2416' : '#d8b98d';
          ctx.fillRect(x, y, CELL, CELL);
        }
        ctx.strokeStyle = 'rgba(251,191,36,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(BX - 1, BY - 1, CELL * 8 + 2, CELL * 8 + 2);

        if (selected != null) {
          const r = Math.floor(selected / 8), c = selected % 8;
          ctx.strokeStyle = 'rgba(251,191,36,0.95)';
          ctx.lineWidth = 3;
          ctx.strokeRect(BX + c * CELL + 2, BY + r * CELL + 2, CELL - 4, CELL - 4);
        }
        for (const d of dests) {
          const r = Math.floor(d.to / 8), c = d.to % 8;
          ctx.fillStyle = 'rgba(52,211,153,0.65)';
          ctx.beginPath(); ctx.arc(BX + c * CELL + CELL / 2, BY + r * CELL + CELL / 2, d.jump >= 0 ? 12 : 7, 0, Math.PI * 2); ctx.fill();
          if (d.jump >= 0) {
            ctx.strokeStyle = 'rgba(52,211,153,0.6)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(BX + c * CELL + CELL / 2, BY + r * CELL + CELL / 2, 16, 0, Math.PI * 2); ctx.stroke();
          }
        }

        for (let i = 0; i < 64; i++) {
          if (!board[i]) continue;
          const r = Math.floor(i / 8), c = i % 8;
          drawPiece(BX + c * CELL + CELL / 2, BY + r * CELL + CELL / 2, board[i]);
        }

        if (state === 'result') {
          ctx.fillStyle = 'rgba(5,3,2,0.74)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = result === 'win' ? '#34d399' : result === 'lose' ? '#fb7185' : '#fbbf24';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText(result === 'win' ? 'YOU WIN!' : result === 'lose' ? 'CPU WINS' : 'DRAW', W / 2, H / 2 - 24);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 20px "Segoe UI", sans-serif';
          ctx.fillText('Streak  ' + streak, W / 2, H / 2 + 14);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to play again', W / 2, H / 2 + 52);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     PYRAMID SOLITAIRE
     ============================================================ */
  A.register({
    id: 'pyramid-solitaire',
    name: 'Pyramid Solitaire',
    emoji: '🔺',
    cat: 'Cards',
    blurb: 'Pair cards that add to 13 and clear the pyramid.',
    glow: '#fbbf24',
    lowerIsBetter: true,
    fmtBest: v => v + ' moves',
    mount(root, api) {
      const W = 560, H = 540, CW = 58, CH = 82, TOP = 18, VGAP = 42, SP = 42, CX = W / 2;
      const SUITS = ['♠', '♥', '♦', '♣'];
      const STOCK = { x: 180, y: 398 };
      const WASTE = { x: 330, y: 398 };
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let pyramid, stock, waste, selected, moves, state, startTime, elapsed, newBest, time;

      const rankLabel = r => r === 1 ? 'A' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : String(r);
      const inRect = (p, x, y, w, h) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
      const pos = (r, c) => ({ x: CX + (c - r / 2) * SP - CW / 2, y: TOP + r * VGAP });

      const bar = A.el('div', 'mini-bar');
      const newBtn = A.el('button', 'btn small', '↻ New deal');
      newBtn.type = 'button';
      bar.appendChild(newBtn);
      root.appendChild(bar);
      newBtn.addEventListener('click', reset);

      function hud() {
        api.hud('Moves <b class="hud-score">' + moves + '</b> · Time <b>' + elapsed.toFixed(0) + 's</b> · Pyramid <b>' + pyramid.flat().filter(c => !c.removed).length + '/28</b>');
      }

      function reset() {
        const deck = [];
        for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ rank: r, suit: s });
        A.shuffle(deck);
        pyramid = [];
        for (let r = 0; r < 7; r++) {
          const row = [];
          for (let c = 0; c <= r; c++) row.push({ card: deck.pop(), removed: false });
          pyramid.push(row);
        }
        stock = deck;
        waste = [];
        selected = null;
        moves = 0;
        state = 'playing';
        startTime = 0;
        elapsed = 0;
        newBest = false;
        time = 0;
        hud();
      }

      function isFree(r, c) {
        if (pyramid[r][c].removed) return false;
        if (r === 6) return true;
        return pyramid[r + 1][c].removed && pyramid[r + 1][c + 1].removed;
      }

      function cardOf(ref) {
        if (!ref) return null;
        if (ref.type === 'waste') return waste[waste.length - 1] || null;
        if (pyramid[ref.r][ref.c].removed) return null;
        return pyramid[ref.r][ref.c].card;
      }

      function removeCards(a, b) {
        for (const ref of [a, b]) {
          if (!ref) continue;
          if (ref.type === 'waste') waste.pop();
          else pyramid[ref.r][ref.c].removed = true;
        }
        moves++;
        api.sfx('match');
        hud();
        if (pyramid.every(row => row.every(cell => cell.removed))) {
          state = 'won';
          elapsed = startTime ? (performance.now() - startTime) / 1000 : 0;
          newBest = api.submit(moves);
          api.sfx('win');
          hud();
        }
      }

      function clickCard(ref) {
        const card = cardOf(ref);
        if (!card) return;
        if (selected) {
          if (selected.type === ref.type && ref.type === 'pyra' && selected.r === ref.r && selected.c === ref.c) {
            selected = null;
            return;
          }
          const sc = cardOf(selected);
          if (sc && sc.rank + card.rank === 13) {
            const sel = selected;
            selected = null;
            removeCards(sel, ref);
            return;
          }
        }
        selected = ref;
        api.sfx('click');
        if (card.rank === 13) {
          selected = null;
          removeCards(ref, null);
        }
      }

      api.pointer(view, {
        down: p => {
          if (state === 'won') { reset(); return; }
          if (!startTime) startTime = performance.now();
          if (inRect(p, STOCK.x, STOCK.y, CW, CH)) {
            if (stock.length) { waste.push(stock.pop()); api.sfx('flip'); }
            else if (waste.length) { while (waste.length) stock.push(waste.pop()); api.sfx('whoosh'); }
            selected = null;
            moves++;
            hud();
            return;
          }
          if (waste.length && inRect(p, WASTE.x, WASTE.y, CW, CH)) { clickCard({ type: 'waste' }); return; }
          for (let r = 6; r >= 0; r--) {
            for (let c = 0; c <= r; c++) {
              if (!isFree(r, c)) continue;
              const { x, y } = pos(r, c);
              if (inRect(p, x, y, CW, CH)) { clickCard({ type: 'pyra', r, c }); return; }
            }
          }
        }
      });

      function drawCard(card, x, y, faceDown, highlight) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#f8fafc';
        A.roundRect(ctx, x, y, CW, CH, 7);
        ctx.fill();
        ctx.restore();
        if (faceDown) {
          ctx.fillStyle = '#312e81';
          A.roundRect(ctx, x + 4, y + 4, CW - 8, CH - 8, 5);
          ctx.fill();
          ctx.strokeStyle = 'rgba(129,140,248,0.4)';
          ctx.lineWidth = 1;
          for (let k = 0; k < 5; k++) {
            ctx.beginPath(); ctx.moveTo(x + 8, y + 12 + k * 14); ctx.lineTo(x + CW - 8, y + 4 + k * 14); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x + 8, y + 4 + k * 14); ctx.lineTo(x + CW - 8, y + 12 + k * 14); ctx.stroke();
          }
        } else {
          const red = card.suit === 1 || card.suit === 2;
          ctx.fillStyle = red ? '#dc2626' : '#0f172a';
          ctx.font = '800 16px "Segoe UI", sans-serif';
          ctx.fillText(rankLabel(card.rank), x + 6, y + 21);
          ctx.font = '14px "Segoe UI", sans-serif';
          ctx.fillText(SUITS[card.suit], x + 6, y + 37);
          ctx.font = '700 24px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(SUITS[card.suit], x + CW / 2, y + CH - 10);
          ctx.textAlign = 'left';
        }
        if (highlight) {
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2.5;
          A.roundRect(ctx, x - 1, y - 1, CW + 2, CH + 2, 8);
          ctx.stroke();
        }
      }

      reset();

      api.loop(dt => {
        time += dt;
        if (state === 'playing' && startTime) {
          elapsed = (performance.now() - startTime) / 1000;
          hud();
        }
        if (state === 'won' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0b2018');
        bg.addColorStop(1, '#040b08');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let r = 0; r < 7; r++) {
          for (let c = 0; c <= r; c++) {
            if (pyramid[r][c].removed) continue;
            const { x, y } = pos(r, c);
            const hl = selected && selected.type === 'pyra' && selected.r === r && selected.c === c;
            drawCard(pyramid[r][c].card, x, y, false, hl);
          }
        }

        if (stock.length) {
          drawCard({ rank: 1, suit: 0 }, STOCK.x, STOCK.y, true, false);
          ctx.fillStyle = 'rgba(226,232,240,0.7)';
          ctx.font = '700 11px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(stock.length), STOCK.x + CW / 2, STOCK.y + CH + 16);
          ctx.textAlign = 'left';
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.lineWidth = 1.5;
          A.roundRect(ctx, STOCK.x, STOCK.y, CW, CH, 7);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.font = '700 22px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('↻', STOCK.x + CW / 2, STOCK.y + CH / 2 + 8);
          ctx.textAlign = 'left';
        }
        if (waste.length) {
          drawCard(waste[waste.length - 1], WASTE.x, WASTE.y, false, selected && selected.type === 'waste');
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,0.10)';
          ctx.lineWidth = 1.5;
          A.roundRect(ctx, WASTE.x, WASTE.y, CW, CH, 7);
          ctx.stroke();
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(139,147,173,0.6)';
        ctx.font = '600 12px "Segoe UI", sans-serif';
        ctx.fillText('Tap two cards that add to 13 · Kings clear alone', W / 2, H - 16);
        ctx.textAlign = 'left';

        if (state === 'won') {
          ctx.fillStyle = 'rgba(4,8,6,0.74)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('PYRAMID CLEARED', W / 2, H / 2 - 20);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText(moves + ' moves · ' + elapsed.toFixed(0) + 's', W / 2, H / 2 + 20);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap for a new deal', W / 2, H / 2 + 58);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     WORD SEARCH
     ============================================================ */
  A.register({
    id: 'word-search',
    name: 'Word Search',
    emoji: '🔎',
    cat: 'Brain',
    blurb: 'Circle every hidden word. Drag to select.',
    glow: '#34d399',
    lowerIsBetter: true,
    fmtBest: v => v.toFixed(1) + 's',
    mount(root, api) {
      const W = 480, H = 570, N = 10, CELL = 38, BX = 50, BY = 20;
      const WORDS = ['NEON', 'ARCADE', 'PIXEL', 'ROBOT', 'LASER', 'ROCKET', 'DRAGON', 'COMBO'];
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let grid, placements, found, startCell, endCell, selecting, startTime, elapsed, state, time;

      function build() {
        const dirs = [];
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) dirs.push([dr, dc]);
        for (let attempt = 0; attempt < 60; attempt++) {
          grid = Array.from({ length: N }, () => Array(N).fill(''));
          placements = [];
          let ok = true;
          for (const word of A.shuffle(WORDS.slice())) {
            let placed = false;
            for (let tries = 0; tries < 300 && !placed; tries++) {
              const [dr, dc] = A.pick(dirs);
              const r0 = A.randInt(0, N - 1), c0 = A.randInt(0, N - 1);
              const cells = [];
              let fit = true;
              for (let k = 0; k < word.length; k++) {
                const r = r0 + dr * k, c = c0 + dc * k;
                if (r < 0 || r >= N || c < 0 || c >= N) { fit = false; break; }
                if (grid[r][c] && grid[r][c] !== word[k]) { fit = false; break; }
                cells.push([r, c]);
              }
              if (!fit) continue;
              cells.forEach(([r, c], k) => { grid[r][c] = word[k]; });
              placements.push({ word, cells });
              placed = true;
            }
            if (!placed) { ok = false; break; }
          }
          if (ok) break;
        }
        const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!grid[r][c]) grid[r][c] = AZ[A.randInt(0, 25)];
        found = new Set();
      }

      function reset() {
        build();
        startCell = null;
        endCell = null;
        selecting = false;
        startTime = 0;
        elapsed = 0;
        state = 'playing';
        time = 0;
        hud();
      }

      function hud() {
        api.hud('Found <b class="hud-score">' + found.size + '/' + WORDS.length + '</b> · Time <b>' + elapsed.toFixed(1) + 's</b>');
      }

      const cellAt = p => {
        const c = Math.floor((p.x - BX) / CELL);
        const r = Math.floor((p.y - BY) / CELL);
        if (r < 0 || r >= N || c < 0 || c >= N) return null;
        return { r, c };
      };

      function lineCells(a, b) {
        if (!a || !b) return [];
        const dr = b.r - a.r, dc = b.c - a.c;
        if (!(dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc))) return [a];
        const len = Math.max(Math.abs(dr), Math.abs(dc)) + 1;
        const sr = Math.sign(dr), sc = Math.sign(dc);
        const out = [];
        for (let k = 0; k < len; k++) out.push({ r: a.r + sr * k, c: a.c + sc * k });
        return out;
      }

      function validate() {
        const cells = lineCells(startCell, endCell);
        if (cells.length < 2) return;
        const word = cells.map(({ r, c }) => grid[r][c]).join('');
        const reversed = word.split('').reverse().join('');
        const match = placements.find(pl => pl.word === word || pl.word === reversed);
        if (match && !found.has(match.word)) {
          found.add(match.word);
          api.sfx('match');
          if (found.size === WORDS.length) {
            state = 'won';
            elapsed = startTime ? (performance.now() - startTime) / 1000 : 0;
            api.submit(Math.round(elapsed * 10) / 10);
            api.sfx('win');
          }
          hud();
        } else {
          api.sfx('move');
        }
      }

      api.pointer(view, {
        down: p => {
          if (state === 'won') { reset(); return; }
          const cell = cellAt(p);
          if (!cell) return;
          if (!startTime) startTime = performance.now();
          startCell = cell;
          endCell = cell;
          selecting = true;
        },
        move: p => {
          if (!selecting) return;
          const cell = cellAt(p);
          if (cell) endCell = cell;
        },
        up: () => {
          if (!selecting) return;
          selecting = false;
          validate();
          startCell = null;
          endCell = null;
        }
      });

      reset();

      api.loop(dt => {
        time += dt;
        if (state === 'playing' && startTime) {
          elapsed = (performance.now() - startTime) / 1000;
          hud();
        }
        if (state === 'won' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0c1420');
        bg.addColorStop(1, '#05080f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        const foundCells = new Set();
        for (const pl of placements) if (found.has(pl.word)) for (const [r, c] of pl.cells) foundCells.add(r + ',' + c);
        const selCells = new Set(selecting ? lineCells(startCell, endCell).map(({ r, c }) => r + ',' + c) : []);

        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const x = BX + c * CELL, y = BY + r * CELL;
            const k = r + ',' + c;
            ctx.fillStyle = foundCells.has(k) ? 'rgba(52,211,153,0.22)' : selCells.has(k) ? 'rgba(34,211,238,0.22)' : 'rgba(255,255,255,0.03)';
            A.roundRect(ctx, x + 1.5, y + 1.5, CELL - 3, CELL - 3, 6);
            ctx.fill();
            ctx.strokeStyle = foundCells.has(k) ? 'rgba(52,211,153,0.4)' : 'rgba(255,255,255,0.07)';
            ctx.lineWidth = 1;
            A.roundRect(ctx, x + 1.5, y + 1.5, CELL - 3, CELL - 3, 6);
            ctx.stroke();
            ctx.fillStyle = foundCells.has(k) ? '#6ee7b7' : '#e2e8f0';
            ctx.font = '800 16px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(grid[r][c], x + CELL / 2, y + CELL / 2 + 6);
            ctx.textAlign = 'left';
          }
        }
        ctx.strokeStyle = 'rgba(52,211,153,0.4)';
        ctx.lineWidth = 2;
        ctx.strokeRect(BX - 2, BY - 2, N * CELL + 4, N * CELL + 4);

        // word list
        const startY = BY + N * CELL + 34;
        placements.forEach((pl, i) => {
          const col = i % 2, row = Math.floor(i / 2);
          const x = 60 + col * 200, y = startY + row * 26;
          const done = found.has(pl.word);
          ctx.fillStyle = done ? 'rgba(52,211,153,0.16)' : 'rgba(255,255,255,0.05)';
          A.roundRect(ctx, x, y - 14, 150, 20, 10);
          ctx.fill();
          ctx.fillStyle = done ? '#34d399' : '#8b93ad';
          ctx.font = '700 11px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(pl.word, x + 75, y);
          if (done) {
            ctx.strokeStyle = 'rgba(52,211,153,0.7)';
            ctx.lineWidth = 1;
            const tw = ctx.measureText(pl.word).width;
            ctx.beginPath(); ctx.moveTo(x + 75 - tw / 2, y - 3); ctx.lineTo(x + 75 + tw / 2, y - 3); ctx.stroke();
          }
          ctx.textAlign = 'left';
        });

        if (state === 'won') {
          ctx.fillStyle = 'rgba(4,8,6,0.74)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#34d399';
          ctx.font = '900 38px "Segoe UI", sans-serif';
          ctx.fillText('ALL WORDS FOUND', W / 2, H / 2 - 20);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText(elapsed.toFixed(1) + ' seconds', W / 2, H / 2 + 20);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap for a new grid', W / 2, H / 2 + 58);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });
})();
