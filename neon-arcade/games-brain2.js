/* NEON ARCADE — brain games, volume 2 */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     WORD LOCK (wordle)
     ============================================================ */
  A.register({
    id: 'word-lock',
    name: 'Word Lock',
    emoji: '🔐',
    cat: 'Brain',
    blurb: 'Six guesses to crack the five-letter word.',
    glow: '#4ade80',
    fmtBest: v => v + ' win streak',
    mount(root, api) {
      const WORDS = ('about above actor acute adopt adult after again agent agree ahead alarm album alert alien align alike alive allow alone along alter amber among angel anger angle angry ankle apart apple apply arena argue arise armor aroma array arrow aside asset atlas audio audit avoid awake award aware awful baker basic batch beach beard beast begin being belly below bench berry birth black blade blame blank blast blaze bleak blend bless blind block blood bloom blown bluff blunt blush board boast bonus boost booth bound brain brand brave bread break breed brick bride brief bring brisk broad broke brown brush build built burst cabin cable camel candy canoe cargo carve catch cause chain chair chalk charm chart chase cheap check chess chest chief child chill choir chose chunk cider civic claim clamp clash class clean clear clerk click cliff climb cling clock clone cloud clown coach coast cobra cocoa colon color comet comic coral couch could count court cover crack craft crane crash crate crazy cream creek crisp cross crowd crown crust curly curse curve cycle daily dance dealt debut decay decor delay delta dense depth derby devil diary digit disco ditch diver dizzy dodge doing donor doubt dough dozen draft drain drama drank drawn dread dream dress dried drift drill drink drive drone drove drown drunk dryer dusty dwell eager eagle early earth easel eaten ebony edged eight elbow elder elect elite email ember empty enact ended enemy enjoy enter entry equal equip error essay ethic event every evoke exact exile exist extra fable faced fairy faith false fancy fatal fault favor feast fence ferry fever fiber field fiery fifth fifty fight final finch first fixed flail flame flash fleet flesh flick fling flint float flock flood floor flour flown fluid flush flute focal focus foggy folks force forge forth forty forum found frame fraud fresh fried front frost frown froze fruit fudge fully funny fuzzy gauge ghost giant given giver glass gleam globe gloom glory glove going grace grade grain grand grant grape graph grasp grass grave gravy great greed green greet grief grill grind groan groom gross group grove grown guard guess guest guide guild guilt habit hairy handy happy harsh haste haunt haven havoc heart heavy hedge hello hence hobby holly honey honor horse hotel hound house hover human humid humor hurry ideal image imply index inner input intro irony issue ivory jacket jelly jewel joint jolly judge juice jumbo karma kayak kneel knife knock known koala label labor laser later laugh layer learn lease least leave legal lemon level lever light lilac limit linen liner links liver lobby local lodge logic loose lover lower loyal lucky lunar lunch lyric magic maker mango maple march marsh match maybe mayor medal media melon mercy merge merit merry metal meter metro midst might mimic minor minus mixed model moist money month moral motel motor mount mouse mouth movie mower mural music naive naked nasal nasty naval needy nerve never newer night noble noise north notch novel nurse nylon oasis occur ocean offer often onion opera orbit order organ other otter ought ounce outer owner oxide ozone paint panel panic paper party pasta patch pause peace peach pearl pedal penny perch phase phone photo piano piece pilot pinch pitch pixel pizza place plain plane plant plate plaza plead pluck point polar porch pound power press price pride prime print prior prism prize probe prone proof proud prove prune pulse punch pupil puppy purse queen query quest queue quick quiet quilt quirk quote radar radio rainy raise rally ranch range rapid raven reach react ready realm rebel refer reign relax relay renew repay reply rider ridge right rigid rinse ripen risen risky rival river roast robin robot rocky rogue roman rough round route royal rugby ruler rumor rural sadly saint salad salon salsa salty sandy sauce scale scarf scary scene scent scope score scout scrap screw scrub seize sense serve seven shade shady shaft shake shall shame shape share shark sharp shave sheep sheer sheet shelf shell shift shine shiny shirt shock shoes shoot shore short shout shown shrub sight silly since siren sixth sixty skate skill skirt skull slate sleep sleet slice slide slime slope small smart smash smell smile smoke snack snake solar solid solve sorry sound south space spark speak spear speed spell spend spicy spider spike spill spine spiral spirit split spoil spoon sport spray squad stack staff stage stain stair stake stale stalk stamp stand stare start state steak steal steam steel steep steer stern stick stiff still sting stock stone stood stool store storm story stout stove straw stray strip stuck study stuff stump style sugar suite sunny super surge sushi swarm swear sweat sweep sweet swift swing sword syrup table taken tally tango taste teach tempo tenor tense tenth thank theft their theme there these thick thief thigh thing think third thorn those three threw throw thumb tiger tight timer tired title toast today token tonic tooth topic torch total touch tough towel tower toxic trace track trade trail train trait trash treat trend trial tribe trick tried troop trout truck truly trunk trust truth tulip tumor tutor twice twist ultra uncle under union unite unity until upper upset urban usage usual utter vague valid value valve vapor vault vegan venue verse video villa vinyl viral virus visit vital vivid vocal vodka voice voter wagon waist watch water weary weave wedge weigh weird whale wheat wheel where which while white whole whose widow width witch woman women world worry worse worst worth would wound woven wrest wrist write wrong yacht yeast yield young youth zebra zesty zonal').split(' ');

      const wrap = A.el('div', 'wl-wrap');
      const grid = A.el('div', 'wl-grid');
      const msg = A.el('div', 'wl-msg');
      const kb = A.el('div', 'wl-keys');
      wrap.append(grid, msg, kb);
      root.appendChild(wrap);

      const tiles = [];
      for (let i = 0; i < 30; i++) {
        const t = A.el('div', 'wl-tile');
        grid.appendChild(t);
        tiles.push(t);
      }

      const keyBtns = {};
      function addKeyRow(letters, withEnter, withBack) {
        const row = A.el('div', 'wl-krow');
        if (withEnter) {
          const b = A.el('button', 'wl-key wide', 'ENTER');
          b.type = 'button';
          b.addEventListener('click', () => type('enter'));
          row.appendChild(b);
        }
        for (const ch of letters) {
          const b = A.el('button', 'wl-key', ch.toUpperCase());
          b.type = 'button';
          b.addEventListener('click', () => type(ch));
          keyBtns[ch] = b;
          row.appendChild(b);
        }
        if (withBack) {
          const b = A.el('button', 'wl-key wide', '⌫');
          b.type = 'button';
          b.addEventListener('click', () => type('back'));
          row.appendChild(b);
        }
        kb.appendChild(row);
      }
      addKeyRow('qwertyuiop', false, false);
      addKeyRow('asdfghjkl', false, false);
      addKeyRow('zxcvbnm', true, true);

      let answer, guesses, cur, state, streak, msgT;

      const mark = (guess, ans) => {
        const res = Array(5).fill('absent');
        const counts = {};
        for (const ch of ans) counts[ch] = (counts[ch] || 0) + 1;
        for (let i = 0; i < 5; i++) {
          if (guess[i] === ans[i]) { res[i] = 'correct'; counts[guess[i]]--; }
        }
        for (let i = 0; i < 5; i++) {
          if (res[i] !== 'correct' && counts[guess[i]] > 0) { res[i] = 'present'; counts[guess[i]]--; }
        }
        return res;
      };

      function hud() {
        api.hud('Streak <b class="hud-score">' + streak + '</b> · Guess ' + Math.min(6, guesses.length + 1) + '/6');
      }

      function reset() {
        answer = A.pick(WORDS);
        guesses = [];
        cur = '';
        state = 'playing';
        msg.innerHTML = '';
        msgT = 0;
        paint();
        hud();
      }

      function paint() {
        for (let i = 0; i < 30; i++) {
          const row = Math.floor(i / 5), col = i % 5;
          const t = tiles[i];
          t.className = 'wl-tile';
          t.textContent = '';
          if (row < guesses.length) {
            const g = guesses[row];
            t.textContent = g.word[col].toUpperCase();
            t.classList.add('filled', g.marks[col]);
          } else if (row === guesses.length && state === 'playing') {
            if (cur[col]) { t.textContent = cur[col].toUpperCase(); t.classList.add('filled'); }
          }
        }
        const best = {};
        for (const g of guesses) {
          for (let i = 0; i < 5; i++) {
            const ch = g.word[i], m = g.marks[i];
            const rank = { absent: 1, present: 2, correct: 3 };
            if (!best[ch] || rank[m] > rank[best[ch]]) best[ch] = m;
          }
        }
        for (const ch in keyBtns) {
          keyBtns[ch].className = 'wl-key' + (best[ch] ? ' ' + best[ch] : '');
        }
      }

      function showResult() {
        const won = state === 'won';
        msg.innerHTML = '<span style="color:' + (won ? '#34d399' : '#fb7185') + '">' +
          (won ? 'Cracked it in ' + guesses.length + '!' : 'It was ' + answer.toUpperCase()) + '</span> ';
        const b = A.el('button', 'btn small primary', 'Next word');
        b.type = 'button';
        b.addEventListener('click', reset);
        msg.appendChild(b);
      }

      function type(ch) {
        if (state !== 'playing') return;
        if (ch === 'enter') {
          if (cur.length !== 5) {
            msg.textContent = 'Five letters, please.';
            msgT = 1.2;
            api.sfx('move');
            return;
          }
          const marks = mark(cur, answer);
          guesses.push({ word: cur, marks });
          const wasWin = cur === answer;
          cur = '';
          if (wasWin) {
            state = 'won';
            streak++;
            api.submit(streak);
            api.sfx('win');
          } else if (guesses.length >= 6) {
            state = 'lost';
            streak = 0;
            api.sfx('lose');
          } else {
            api.sfx('drop');
          }
          paint();
          hud();
          if (state !== 'playing') showResult();
        } else if (ch === 'back') {
          cur = cur.slice(0, -1);
          paint();
        } else if (cur.length < 5) {
          cur += ch;
          paint();
        }
      }

      api.onKey(e => {
        if (e.code === 'Enter') type('enter');
        else if (e.code === 'Backspace') type('back');
        else if (/^Key[A-Z]$/.test(e.code)) type(e.code.slice(3).toLowerCase());
      });

      streak = 0;
      reset();
    }
  });

  /* ============================================================
     MATH BLITZ
     ============================================================ */
  A.register({
    id: 'math-blitz',
    name: 'Math Blitz',
    emoji: '➗',
    cat: 'Brain',
    blurb: 'Forty seconds of arithmetic at full tilt.',
    glow: '#fbbf24',
    fmtBest: v => v + ' solved',
    mount(root, api) {
      const wrap = A.el('div', 'mb-wrap');
      const top = A.el('div', 'mb-top');
      const problem = A.el('div', 'mb-problem');
      const answers = A.el('div', 'mb-answers');
      const bar = A.el('div', 'ws-bar', '<i></i>');
      wrap.append(top, problem, answers, bar);
      root.appendChild(wrap);
      const barFill = bar.querySelector('i');

      let score, timeLeft, state, current;

      function hudText() {
        top.innerHTML = 'Time <b>' + Math.max(0, timeLeft).toFixed(1) + 's</b> · Solved <b>' + score + '</b>';
      }

      function gen() {
        const ops = ['+', '-'];
        if (score >= 4) ops.push('×');
        if (score >= 9) ops.push('÷');
        const op = A.pick(ops);
        let a, b, ans;
        if (op === '+') { a = A.randInt(2, 20 + score * 3); b = A.randInt(2, 20 + score * 3); ans = a + b; }
        else if (op === '-') { a = A.randInt(12, 34 + score * 3); b = A.randInt(2, a - 1); ans = a - b; }
        else if (op === '×') { a = A.randInt(2, 9 + Math.min(score, 6)); b = A.randInt(2, 9); ans = a * b; }
        else { b = A.randInt(2, 9); ans = A.randInt(2, 9); a = b * ans; }
        const set = new Set([ans]);
        while (set.size < 4) {
          let d = ans + A.randInt(-12, 12);
          if (d < 0) d = Math.abs(d) + 1;
          if (d !== ans) set.add(d);
        }
        return { text: a + ' ' + op + ' ' + b + ' = ?', ans, choices: A.shuffle([...set]) };
      }

      function next() {
        current = gen();
        problem.textContent = current.text;
        answers.innerHTML = '';
        current.choices.forEach(c => {
          const btn = A.el('button', 'mb-answer', String(c));
          btn.type = 'button';
          btn.addEventListener('click', () => pick(c));
          answers.appendChild(btn);
        });
      }

      function pick(v) {
        if (state !== 'playing') return;
        if (v === current.ans) { score++; api.sfx('match'); }
        else { timeLeft = Math.max(0, timeLeft - 2); api.sfx('buzzer'); }
        next();
        hudText();
      }

      function end() {
        state = 'done';
        answers.innerHTML = '';
        problem.textContent = '';
        const isBest = api.submit(score);
        top.innerHTML = '';
        const panel = A.el('div', 'mb-final');
        panel.innerHTML = '<div class="big">' + score + '</div><p>problems solved' + (isBest ? ' · ★ new best' : '') + '</p>';
        const btn = A.el('button', 'btn primary', 'Go again');
        btn.type = 'button';
        btn.addEventListener('click', reset);
        panel.appendChild(btn);
        wrap.insertBefore(panel, answers);
        barFill.style.width = '0%';
      }

      function reset() {
        score = 0;
        timeLeft = 40;
        state = 'playing';
        wrap.querySelector('.mb-final')?.remove();
        barFill.style.width = '100%';
        next();
        hudText();
      }

      api.interval(() => {
        if (state !== 'playing') return;
        timeLeft = Math.max(0, timeLeft - 0.1);
        barFill.style.width = (timeLeft / 40 * 100) + '%';
        hudText();
        if (timeLeft <= 0) end();
      }, 100);

      api.onKey(e => {
        if (state !== 'playing') return;
        const m = /^Digit([1-4])$/.exec(e.code);
        if (!m) return;
        const btn = answers.children[Number(m[1]) - 1];
        if (btn) btn.click();
      });

      reset();
    }
  });

  /* ============================================================
     COLOR CLASH (stroop)
     ============================================================ */
  A.register({
    id: 'color-clash',
    name: 'Color Clash',
    emoji: '🌈',
    cat: 'Brain',
    blurb: 'Say the ink color, not the word. Your brain will argue.',
    glow: '#f472b6',
    fmtBest: v => v + ' correct',
    mount(root, api) {
      const COLORS = [
        { name: 'RED', hex: '#f87171' }, { name: 'GREEN', hex: '#4ade80' },
        { name: 'BLUE', hex: '#60a5fa' }, { name: 'YELLOW', hex: '#facc15' },
        { name: 'PURPLE', hex: '#c084fc' }, { name: 'ORANGE', hex: '#fb923c' },
        { name: 'PINK', hex: '#f472b6' }, { name: 'CYAN', hex: '#22d3ee' }
      ];
      const wrap = A.el('div', 'cc-wrap');
      const top = A.el('div', 'mb-top');
      const wordEl = A.el('div', 'cc-word');
      const prompt = A.el('div', 'cc-prompt', 'Pick the INK color');
      const options = A.el('div', 'cc-options');
      const bar = A.el('div', 'ws-bar', '<i></i>');
      wrap.append(top, wordEl, prompt, options, bar);
      root.appendChild(wrap);
      const barFill = bar.querySelector('i');

      let score, timeLeft, state, ink;

      function hudText() {
        top.innerHTML = 'Time <b>' + Math.max(0, timeLeft).toFixed(1) + 's</b> · Correct <b>' + score + '</b>';
      }

      function next() {
        const word = A.pick(COLORS);
        do { ink = A.pick(COLORS); } while (ink === word);
        wordEl.textContent = word.name;
        wordEl.style.color = ink.hex;
        wordEl.style.textShadow = '0 0 30px ' + ink.hex + '66';
        const others = A.shuffle(COLORS.filter(c => c !== ink)).slice(0, 3);
        const opts = A.shuffle([ink, ...others]);
        options.innerHTML = '';
        opts.forEach(c => {
          const b = A.el('button', 'cc-opt');
          b.type = 'button';
          b.innerHTML = '<span class="cc-dot" style="background:' + c.hex + ';box-shadow:0 0 12px ' + c.hex + '88"></span>' + c.name;
          b.addEventListener('click', () => pick(c));
          options.appendChild(b);
        });
      }

      function pick(c) {
        if (state !== 'playing') return;
        if (c === ink) { score++; api.sfx('match'); }
        else { timeLeft = Math.max(0, timeLeft - 2); api.sfx('buzzer'); }
        next();
        hudText();
      }

      function end() {
        state = 'done';
        options.innerHTML = '';
        wordEl.textContent = '';
        prompt.textContent = '';
        const isBest = api.submit(score);
        top.innerHTML = '';
        const panel = A.el('div', 'mb-final');
        panel.innerHTML = '<div class="big">' + score + '</div><p>correct colors' + (isBest ? ' · ★ new best' : '') + '</p>';
        const btn = A.el('button', 'btn primary', 'Again');
        btn.type = 'button';
        btn.addEventListener('click', reset);
        panel.appendChild(btn);
        wrap.insertBefore(panel, options);
        barFill.style.width = '0%';
      }

      function reset() {
        score = 0;
        timeLeft = 30;
        state = 'playing';
        wrap.querySelector('.mb-final')?.remove();
        prompt.textContent = 'Pick the INK color';
        barFill.style.width = '100%';
        next();
        hudText();
      }

      api.interval(() => {
        if (state !== 'playing') return;
        timeLeft = Math.max(0, timeLeft - 0.1);
        barFill.style.width = (timeLeft / 30 * 100) + '%';
        hudText();
        if (timeLeft <= 0) end();
      }, 100);

      api.onKey(e => {
        if (state !== 'playing') return;
        const m = /^Digit([1-4])$/.exec(e.code);
        if (!m) return;
        const b = options.children[Number(m[1]) - 1];
        if (b) b.click();
      });

      reset();
    }
  });

  /* ============================================================
     FOCUS GRID (schulte table)
     ============================================================ */
  A.register({
    id: 'focus-grid',
    name: 'Focus Grid',
    emoji: '👁️',
    cat: 'Brain',
    blurb: 'Find 1 to 25 in order. Faster. Faster.',
    glow: '#22d3ee',
    lowerIsBetter: true,
    fmtBest: v => v.toFixed(1) + 's',
    mount(root, api) {
      const W = 480, H = 480, N = 5, CELL = 82, GAP = 8;
      const OX = (W - (N * CELL + (N - 1) * GAP)) / 2;
      const OY = OX;
      const view = api.canvas(W, H);
      const ctx = view.ctx;

      let order, next, found, state, startTime, elapsed, wrongT, time;

      function hud() {
        api.hud('Find <b class="hud-score">' + (next > 25 ? '✓' : next) + '</b> · Time <b>' + elapsed.toFixed(1) + 's</b>');
      }

      function reset() {
        order = A.shuffle(Array.from({ length: 25 }, (_, i) => i + 1));
        next = 1;
        found = new Set();
        state = 'playing';
        startTime = 0;
        elapsed = 0;
        wrongT = 0;
        time = 0;
        hud();
      }

      function click(p) {
        if (state === 'won') { reset(); return; }
        if (state !== 'playing') return;
        const c = Math.floor((p.x - OX) / (CELL + GAP));
        const r = Math.floor((p.y - OY) / (CELL + GAP));
        if (r < 0 || r >= N || c < 0 || c >= N) return;
        const idx = r * N + c;
        if (found.has(idx)) return;
        if (!startTime) startTime = performance.now();
        if (order[idx] === next) {
          found.add(idx);
          api.sfx('pop');
          next++;
          if (next > 25) {
            state = 'won';
            elapsed = (performance.now() - startTime) / 1000;
            api.submit(Math.round(elapsed * 10) / 10);
            api.sfx('win');
          }
          hud();
        } else {
          wrongT = 0.35;
          api.sfx('move');
        }
      }

      api.pointer(view, { down: click });

      reset();

      api.loop(dt => {
        time += dt;
        wrongT = Math.max(0, wrongT - dt);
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

        for (let i = 0; i < 25; i++) {
          const r = Math.floor(i / N), c = i % N;
          const x = OX + c * (CELL + GAP), y = OY + r * (CELL + GAP);
          const done = found.has(i);
          const g = ctx.createLinearGradient(x, y, x, y + CELL);
          if (done) {
            g.addColorStop(0, 'rgba(52,211,153,0.28)');
            g.addColorStop(1, 'rgba(16,185,129,0.10)');
          } else {
            g.addColorStop(0, 'rgba(255,255,255,0.075)');
            g.addColorStop(1, 'rgba(255,255,255,0.025)');
          }
          ctx.fillStyle = g;
          A.roundRect(ctx, x, y, CELL, CELL, 12);
          ctx.fill();
          ctx.strokeStyle = done ? 'rgba(52,211,153,0.45)' : 'rgba(255,255,255,0.10)';
          ctx.lineWidth = 1;
          A.roundRect(ctx, x, y, CELL, CELL, 12);
          ctx.stroke();
          ctx.fillStyle = done ? 'rgba(52,211,153,0.5)' : '#e2e8f0';
          ctx.font = '800 28px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(order[i]), x + CELL / 2, y + CELL / 2 + 10);
          ctx.textAlign = 'left';
        }

        if (wrongT > 0) {
          ctx.fillStyle = 'rgba(251,113,133,' + wrongT + ')';
          ctx.fillRect(0, 0, W, H);
        }

        if (state === 'won') {
          ctx.fillStyle = 'rgba(5,8,15,0.74)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#34d399';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('SHARP EYES', W / 2, H / 2 - 20);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 26px "Segoe UI", sans-serif';
          ctx.fillText(elapsed.toFixed(1) + ' seconds', W / 2, H / 2 + 20);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Tap to go again', W / 2, H / 2 + 58);
          ctx.textAlign = 'left';
        }
      });
    }
  });
})();
