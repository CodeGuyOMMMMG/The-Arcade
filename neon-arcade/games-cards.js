/* NEON ARCADE — card games */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     VIDEO POKER
     ============================================================ */
  A.register({
    id: 'video-poker',
    name: 'Video Poker',
    emoji: '🂡',
    cat: 'Cards',
    blurb: 'Jacks or better. Hold, redraw, chase the royal.',
    glow: '#34d399',
    fmtBest: v => '$' + v,
    mount(root, api) {
      const W = 560, H = 380, CW = 86, CH = 124, GAP = 14;
      const X0 = (W - (CW * 5 + GAP * 4)) / 2;
      const CARD_Y = 84;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const SUITS = ['♠', '♥', '♦', '♣'];
      const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
      const BET = 10;
      const PAYTABLE = [
        ['Royal Flush', 250], ['Straight Flush', 50], ['Four of a Kind', 25],
        ['Full House', 9], ['Flush', 6], ['Straight', 4], ['Three of a Kind', 3],
        ['Two Pair', 2], ['Jacks or Better', 1]
      ];

      const bar = A.el('div', 'mini-bar');
      const actionBtn = A.el('button', 'btn small primary', 'Deal');
      actionBtn.type = 'button';
      bar.appendChild(actionBtn);
      root.appendChild(bar);

      let deck, hand, held, bank, state, message, msgColor, time, newBest;

      function rankVal(r) {
        if (r === 'A') return 14;
        if (r === 'K') return 13;
        if (r === 'Q') return 12;
        if (r === 'J') return 11;
        return Number(r);
      }

      function newDeck() {
        const d = [];
        for (const s of SUITS) for (const r of RANKS) d.push({ rank: r, suit: s });
        return A.shuffle(d);
      }

      function drawCard() {
        if (deck.length < 10) deck = newDeck();
        return deck.pop();
      }

      function evaluate(cards) {
        const ranks = cards.map(c => rankVal(c.rank)).sort((a, b) => a - b);
        const flush = cards.every(c => c.suit === cards[0].suit);
        const counts = {};
        for (const v of ranks) counts[v] = (counts[v] || 0) + 1;
        const groups = Object.values(counts).sort((a, b) => b - a);
        const uniq = [...new Set(ranks)];
        const straight = uniq.length === 5 && (uniq[4] - uniq[0] === 4 || (uniq[0] === 2 && uniq[4] === 14));
        if (flush && straight && uniq[0] === 10) return { name: 'Royal Flush!', mult: 250 };
        if (flush && straight) return { name: 'Straight Flush', mult: 50 };
        if (groups[0] === 4) return { name: 'Four of a Kind', mult: 25 };
        if (groups[0] === 3 && groups[1] === 2) return { name: 'Full House', mult: 9 };
        if (flush) return { name: 'Flush', mult: 6 };
        if (straight) return { name: 'Straight', mult: 4 };
        if (groups[0] === 3) return { name: 'Three of a Kind', mult: 3 };
        if (groups[0] === 2 && groups[1] === 2) return { name: 'Two Pair', mult: 2 };
        if (groups[0] === 2) {
          const pair = Number(Object.keys(counts).find(k => counts[k] === 2));
          if (pair >= 11) return { name: 'Jacks or Better', mult: 1 };
          return { name: 'Low Pair', mult: 0 };
        }
        return { name: 'Nothing', mult: 0 };
      }

      function hud() {
        api.hud('Bank <b class="hud-score">$' + bank + '</b> · Bet <b>$' + BET + '</b>');
      }

      function resetGame() {
        deck = newDeck();
        hand = [];
        held = [false, false, false, false, false];
        bank = 100;
        state = 'ready';
        message = 'Hold cards, then draw. Jacks or better pays.';
        msgColor = '#8b93ad';
        time = 0;
        newBest = false;
        hud();
        updateBtn();
      }

      function updateBtn() {
        actionBtn.textContent = state === 'draw' ? 'Draw' : 'Deal';
        actionBtn.disabled = false;
      }

      function act() {
        if (state === 'draw') {
          for (let i = 0; i < 5; i++) if (!held[i]) hand[i] = drawCard();
          const res = evaluate(hand);
          const payout = res.mult * BET;
          bank += payout;
          state = 'result';
          held = [false, false, false, false, false];
          if (payout > 0) {
            message = res.name + '  ·  +$' + payout;
            msgColor = res.mult >= 6 ? '#fbbf24' : '#34d399';
            api.sfx(res.mult >= 6 ? 'win' : 'coin');
          } else {
            message = 'No pay. Deal again?';
            msgColor = '#8b93ad';
            api.sfx('move');
          }
          newBest = api.submit(bank);
          if (bank < BET) {
            bank = 100;
            message = 'Fresh stack: $100';
          }
          hud();
          updateBtn();
          return;
        }
        if (state === 'ready' || state === 'result') {
          if (bank < BET) bank = 100;
          bank -= BET;
          hand = [drawCard(), drawCard(), drawCard(), drawCard(), drawCard()];
          held = [false, false, false, false, false];
          state = 'draw';
          message = 'Tap cards to hold them, then draw.';
          msgColor = '#8b93ad';
          api.sfx('flip');
          hud();
          updateBtn();
        }
      }

      actionBtn.addEventListener('click', act);

      api.pointer(view, {
        down: p => {
          if (state !== 'draw') return;
          const i = Math.floor((p.x - X0) / (CW + GAP));
          if (i < 0 || i > 4) return;
          if (p.x > X0 + i * (CW + GAP) + CW) return;
          if (p.y < CARD_Y || p.y > CARD_Y + CH) return;
          held[i] = !held[i];
          api.sfx('click');
        }
      });

      api.onKey(e => {
        if (e.code === 'Space') { act(); return; }
        const m = /^Digit([1-5])$/.exec(e.code);
        if (m && state === 'draw') {
          const i = Number(m[1]) - 1;
          held[i] = !held[i];
          api.sfx('click');
        }
      });

      function cardFace(card, x, y) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 5;
        ctx.fillStyle = '#f8fafc';
        A.roundRect(ctx, x, y, CW, CH, 9);
        ctx.fill();
        ctx.restore();
        const red = card.suit === '♥' || card.suit === '♦';
        ctx.fillStyle = red ? '#dc2626' : '#0f172a';
        ctx.font = '800 24px "Segoe UI", sans-serif';
        ctx.fillText(card.rank, x + 9, y + 30);
        ctx.font = '20px "Segoe UI", sans-serif';
        ctx.fillText(card.suit, x + 9, y + 52);
        ctx.font = '700 46px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(card.suit, x + CW / 2, y + CH - 16);
        ctx.textAlign = 'left';
      }

      resetGame();

      api.loop(dt => {
        time += dt;

        /* ---------- draw ---------- */
        const bg = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, 480);
        bg.addColorStop(0, '#0d1f2e');
        bg.addColorStop(1, '#050a10');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(52,211,153,0.75)';
        ctx.font = '800 11px "Segoe UI", sans-serif';
        ctx.fillText('JACKS OR BETTER · 5 CARD DRAW', W / 2, 30);
        ctx.textAlign = 'left';

        for (let i = 0; i < 5; i++) {
          const x = X0 + i * (CW + GAP);
          if (!hand[i]) {
            ctx.strokeStyle = 'rgba(255,255,255,0.10)';
            ctx.lineWidth = 1.5;
            A.roundRect(ctx, x, CARD_Y, CW, CH, 9);
            ctx.stroke();
            continue;
          }
          cardFace(hand[i], x, CARD_Y);
          if (held[i]) {
            ctx.fillStyle = 'rgba(34,211,238,0.95)';
            A.roundRect(ctx, x + CW / 2 - 26, CARD_Y - 24, 52, 18, 9);
            ctx.fill();
            ctx.fillStyle = '#04121a';
            ctx.font = '800 10px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('HELD', x + CW / 2, CARD_Y - 11);
            ctx.textAlign = 'left';
            ctx.strokeStyle = 'rgba(34,211,238,0.9)';
            ctx.lineWidth = 2;
            A.roundRect(ctx, x - 1, CARD_Y - 1, CW + 2, CH + 2, 10);
            ctx.stroke();
          }
        }

        if (message) {
          ctx.textAlign = 'center';
          ctx.fillStyle = msgColor;
          ctx.font = '800 16px "Segoe UI", sans-serif';
          ctx.fillText(message, W / 2, 238);
          ctx.textAlign = 'left';
        }

        // paytable
        for (let i = 0; i < PAYTABLE.length; i++) {
          const col = i < 5 ? 0 : 1;
          const row = i < 5 ? i : i - 5;
          const x = col === 0 ? 92 : 316;
          const y = 276 + row * 19;
          const [name, mult] = PAYTABLE[i];
          ctx.fillStyle = 'rgba(139,147,173,0.6)';
          ctx.font = '600 12px "Segoe UI", sans-serif';
          ctx.fillText(name, x, y);
          ctx.fillStyle = 'rgba(52,211,153,0.65)';
          ctx.textAlign = 'right';
          ctx.fillText('$' + mult * BET, x + 152, y);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     SOLITAIRE (Klondike, draw one)
     ============================================================ */
  A.register({
    id: 'solitaire',
    name: 'Solitaire',
    emoji: '🃏',
    cat: 'Cards',
    blurb: 'The classic desk-clearing patience test.',
    glow: '#f472b6',
    lowerIsBetter: true,
    fmtBest: v => v + ' moves',
    mount(root, api) {
      const W = 560, H = 640, CW = 64, CH = 90;
      const TX = 16, TY = 132, COLW = 76;
      const SUITS = ['♠', '♥', '♦', '♣'];
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let stock, waste, foundations, tableau, selected, moves, state, startTime, elapsed, lastHud, newBest;

      const bar = A.el('div', 'mini-bar');
      const newBtn = A.el('button', 'btn small', '↻ New deal');
      newBtn.type = 'button';
      bar.appendChild(newBtn);
      root.appendChild(bar);
      newBtn.addEventListener('click', reset);

      const isRed = s => s === 1 || s === 2;
      const rankLabel = r => r === 1 ? 'A' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : String(r);

      function freshDeck() {
        const d = [];
        for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) d.push({ rank: r, suit: s, up: false });
        return A.shuffle(d);
      }

      function hud() {
        api.hud('Moves <b class="hud-score">' + moves + '</b> · Time <b>' + elapsed.toFixed(0) + 's</b>' + (state === 'won' ? ' · You cleared it!' : ''));
      }

      function reset() {
        const deck = freshDeck();
        tableau = Array.from({ length: 7 }, () => []);
        for (let i = 0; i < 7; i++) {
          for (let j = 0; j <= i; j++) {
            const c = deck.pop();
            c.up = j === i;
            tableau[i].push(c);
          }
        }
        stock = deck;
        for (const c of stock) c.up = false;
        waste = [];
        foundations = [[], [], [], []];
        selected = null;
        moves = 0;
        state = 'playing';
        startTime = performance.now();
        elapsed = 0;
        lastHud = '';
        newBest = false;
        hud();
      }

      function cardsOf(sel) {
        if (!sel) return [];
        if (sel.type === 'waste') return waste.length ? [waste[waste.length - 1]] : [];
        return tableau[sel.col].slice(sel.index);
      }

      function validRun(cards, index) {
        for (let k = index; k < cards.length - 1; k++) {
          if (!cards[k].up || !cards[k + 1].up) return false;
          if (cards[k].rank !== cards[k + 1].rank + 1) return false;
          if (isRed(cards[k].suit) === isRed(cards[k + 1].suit)) return false;
        }
        return cards[index].up;
      }

      function win() {
        state = 'won';
        elapsed = (performance.now() - startTime) / 1000;
        newBest = api.submit(moves);
        api.sfx('win');
        hud();
      }

      function moveCards(destType, destCol) {
        const cards = cardsOf(selected);
        if (!cards.length) return;
        if (selected.type === 'waste') {
          waste.pop();
        } else {
          tableau[selected.col].splice(selected.index);
          const t = tableau[selected.col];
          if (t.length && !t[t.length - 1].up) {
            t[t.length - 1].up = true;
            api.sfx('flip');
          }
        }
        if (destType === 'tableau') tableau[destCol].push(...cards);
        else foundations[destCol].push(...cards);
        moves++;
        selected = null;
        api.sfx('drop');
        if (foundations.every(f => f.length === 13)) win();
        hud();
      }

      function tryMove(destType, destCol) {
        const cards = cardsOf(selected);
        if (!cards.length) return false;
        const c = cards[0];
        if (destType === 'foundation') {
          if (cards.length !== 1) return false;
          const f = foundations[destCol];
          if (f.length) {
            const top = f[f.length - 1];
            if (top.suit !== c.suit || top.rank !== c.rank - 1) return false;
          } else if (c.rank !== 1) return false;
          moveCards(destType, destCol);
          return true;
        }
        if (destType === 'tableau') {
          const t = tableau[destCol];
          if (t.length) {
            const top = t[t.length - 1];
            if (!top.up) return false;
            if (top.rank !== c.rank + 1) return false;
            if (isRed(top.suit) === isRed(c.suit)) return false;
          } else if (c.rank !== 13) return false;
          moveCards(destType, destCol);
          return true;
        }
        return false;
      }

      function stockAction() {
        if (stock.length) {
          const c = stock.pop();
          c.up = true;
          waste.push(c);
          api.sfx('flip');
        } else if (waste.length) {
          while (waste.length) {
            const c = waste.pop();
            c.up = false;
            stock.push(c);
          }
          api.sfx('whoosh');
        }
        selected = null;
      }

      function cardY(col, i) {
        let y = TY;
        for (let k = 0; k < i; k++) y += tableau[col][k].up ? 24 : 12;
        return y;
      }

      function click(x, y) {
        if (state === 'won') { reset(); return; }
        const inRect = (rx, ry, rw, rh) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;

        if (inRect(TX, 16, CW, CH)) { stockAction(); return; }

        if (waste.length && inRect(92, 16, CW, CH)) {
          if (selected && selected.type === 'waste') selected = null;
          else { selected = { type: 'waste' }; api.sfx('click'); }
          return;
        }

        for (let i = 0; i < 4; i++) {
          if (inRect(244 + i * COLW, 16, CW, CH)) {
            if (selected) tryMove('foundation', i);
            return;
          }
        }

        for (let col = 0; col < 7; col++) {
          const cards = tableau[col];
          for (let i = cards.length - 1; i >= 0; i--) {
            const cy = cardY(col, i);
            if (!inRect(TX + col * COLW, cy, CW, CH)) continue;
            if (!cards[i].up) return;
            if (selected) {
              if (selected.type === 'tableau' && selected.col === col && selected.index === i) {
                selected = null;
                return;
              }
              if (selected.type === 'tableau' && selected.col === col) selected = null;
              else if (tryMove('tableau', col)) return;
            }
            if (validRun(cards, i)) {
              selected = { type: 'tableau', col, index: i };
              api.sfx('click');
            }
            return;
          }
        }
      }

      api.pointer(view, {
        down: p => click(p.x, p.y)
      });

      function drawCardFace(card, x, y, highlight) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 9;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#f8fafc';
        A.roundRect(ctx, x, y, CW, CH, 8);
        ctx.fill();
        ctx.restore();

        if (!card.up) {
          ctx.fillStyle = '#312e81';
          A.roundRect(ctx, x + 4, y + 4, CW - 8, CH - 8, 5);
          ctx.fill();
          ctx.strokeStyle = 'rgba(129,140,248,0.4)';
          ctx.lineWidth = 1;
          for (let k = 0; k < 6; k++) {
            ctx.beginPath();
            ctx.moveTo(x + 8, y + 12 + k * 13);
            ctx.lineTo(x + CW - 8, y + 4 + k * 13);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + 8, y + 4 + k * 13);
            ctx.lineTo(x + CW - 8, y + 12 + k * 13);
            ctx.stroke();
          }
        } else {
          const red = isRed(card.suit);
          ctx.fillStyle = red ? '#dc2626' : '#0f172a';
          ctx.font = '800 18px "Segoe UI", sans-serif';
          ctx.fillText(rankLabel(card.rank), x + 7, y + 23);
          ctx.font = '15px "Segoe UI", sans-serif';
          ctx.fillText(SUITS[card.suit], x + 7, y + 40);
          ctx.font = '700 28px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(SUITS[card.suit], x + CW / 2, y + CH - 12);
          ctx.textAlign = 'left';
        }
        if (highlight) {
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2.5;
          A.roundRect(ctx, x - 1, y - 1, CW + 2, CH + 2, 9);
          ctx.stroke();
        }
      }

      function slot(x, y, label) {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        A.roundRect(ctx, x, y, CW, CH, 8);
        ctx.stroke();
        if (label) {
          ctx.fillStyle = 'rgba(255,255,255,0.10)';
          ctx.font = '700 28px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(label, x + CW / 2, y + CH / 2 + 10);
          ctx.textAlign = 'left';
        }
      }

      reset();

      api.loop(dt => {
        if (state === 'playing') {
          elapsed = (performance.now() - startTime) / 1000;
          const s = 'Moves <b class="hud-score">' + moves + '</b> · Time <b>' + elapsed.toFixed(0) + 's</b>';
          if (s !== lastHud) { lastHud = s; api.hud(s); }
        }
        if (state === 'won' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0c2018');
        bg.addColorStop(1, '#050b08');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // top row
        if (stock.length) {
          drawCardFace({ up: false }, TX, 16, false);
          ctx.strokeStyle = 'rgba(255,255,255,0.10)';
          ctx.lineWidth = 1;
          A.roundRect(ctx, TX + 3, 19, CW, CH, 8); ctx.stroke();
        } else {
          slot(TX, 16, '↻');
        }

        if (waste.length) {
          const hl = selected && selected.type === 'waste';
          drawCardFace(waste[waste.length - 1], 92, 16, hl);
        } else {
          slot(92, 16, '');
        }

        for (let i = 0; i < 4; i++) {
          const x = 244 + i * COLW;
          if (foundations[i].length) drawCardFace(foundations[i][foundations[i].length - 1], x, 16, false);
          else slot(x, 16, SUITS[i]);
        }

        for (let col = 0; col < 7; col++) {
          const cards = tableau[col];
          if (!cards.length) {
            slot(TX + col * COLW, TY, '');
            continue;
          }
          for (let i = 0; i < cards.length; i++) {
            const hl = selected && selected.type === 'tableau' && selected.col === col && i >= selected.index;
            drawCardFace(cards[i], TX + col * COLW, cardY(col, i), hl);
          }
        }

        if (state === 'won') {
          ctx.fillStyle = 'rgba(4,8,6,0.75)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 44px "Segoe UI", sans-serif';
          ctx.fillText('YOU WON!', W / 2, H / 2 - 24);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 22px "Segoe UI", sans-serif';
          ctx.fillText(moves + ' moves · ' + elapsed.toFixed(0) + 's', W / 2, H / 2 + 18);
          if (newBest) {
            ctx.fillStyle = '#34d399';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 48);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap for a new deal', W / 2, H / 2 + 84);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });
})();
