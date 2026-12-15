/* ============================================================
   NEON ARCADE — core engine + shell
   ============================================================ */
(function () {
  'use strict';

  const Arcade = (window.Arcade = { games: [] });

  /* ---------------- utilities ---------------- */
  Arcade.register = game => Arcade.games.push(game);
  Arcade.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  Arcade.lerp = (a, b, t) => a + (b - a) * t;
  Arcade.rand = (a, b) => a + Math.random() * (b - a);
  Arcade.randInt = (a, b) => Math.floor(Arcade.rand(a, b + 1));
  Arcade.pick = arr => arr[Math.floor(Math.random() * arr.length)];
  Arcade.shuffle = arr => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  Arcade.el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  Arcade.roundRect = (ctx, x, y, w, h, r) => {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  /* ---------------- storage ---------------- */
  const PREFIX = 'neon-arcade:';
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(PREFIX + key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) { /* ignore */ }
    }
  };
  Arcade.store = store;

  /* ---------------- audio ---------------- */
  let audioCtx = null;
  let muted = !!store.get('muted', false);

  function audio() {
    if (!audioCtx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      } catch (e) { audioCtx = null; }
    }
    return audioCtx;
  }
  function unlockAudio() {
    const a = audio();
    if (a && a.state === 'suspended') a.resume().catch(() => {});
  }
  Arcade.unlockAudio = unlockAudio;

  function tone(freq, dur = 0.1, type = 'sine', vol = 0.05, slideTo) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    try {
      const t = a.currentTime;
      const osc = a.createOscillator();
      const gain = a.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(a.destination);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    } catch (e) { /* ignore */ }
  }
  Arcade.tone = tone;

  function noise(dur = 0.25, vol = 0.07, cutoff = 1400) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    try {
      const len = Math.max(1, Math.floor(a.sampleRate * dur));
      const buffer = a.createBuffer(1, len, a.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = a.createBufferSource();
      src.buffer = buffer;
      const filter = a.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const gain = a.createGain();
      gain.gain.value = vol;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(a.destination);
      src.start();
    } catch (e) { /* ignore */ }
  }

  const SFX = {
    click: () => tone(540, 0.05, 'square', 0.022, 430),
    move: () => tone(240, 0.035, 'triangle', 0.018),
    eat: () => { tone(660, 0.07, 'sine', 0.045, 990); },
    hit: () => tone(220, 0.12, 'square', 0.04, 110),
    boom: () => noise(0.3, 0.07, 900),
    jump: () => tone(320, 0.13, 'sine', 0.04, 620),
    flap: () => tone(420, 0.07, 'triangle', 0.035, 620),
    lose: () => { tone(330, 0.18, 'sawtooth', 0.04, 220); setTimeout(() => tone(180, 0.35, 'sawtooth', 0.04, 90), 130); },
    win: () => { tone(523, 0.12, 'sine', 0.05); setTimeout(() => tone(659, 0.12, 'sine', 0.05), 110); setTimeout(() => tone(784, 0.22, 'sine', 0.05), 220); },
    flip: () => tone(420, 0.05, 'triangle', 0.025, 520),
    match: () => { tone(660, 0.1, 'sine', 0.045); setTimeout(() => tone(990, 0.16, 'sine', 0.045), 90); },
    drop: () => tone(170, 0.08, 'triangle', 0.04, 110),
    line: () => { tone(440, 0.09, 'square', 0.035); setTimeout(() => tone(660, 0.09, 'square', 0.035), 80); setTimeout(() => tone(880, 0.16, 'square', 0.035), 160); },
    pop: () => tone(880, 0.06, 'sine', 0.035, 300),
    coin: () => { tone(880, 0.08, 'square', 0.03); setTimeout(() => tone(1320, 0.15, 'square', 0.03), 70); },
    bonk: () => tone(120, 0.14, 'square', 0.05, 60),
    whoosh: () => noise(0.14, 0.03, 2400),
    tick: () => tone(700, 0.03, 'square', 0.015),
    buzzer: () => tone(140, 0.4, 'sawtooth', 0.05, 100),
    paddle: () => tone(300, 0.05, 'square', 0.03, 380),
    brick: () => tone(600, 0.05, 'square', 0.03, 800),
    splash: () => noise(0.2, 0.05, 600),
    hop: () => tone(500, 0.06, 'sine', 0.03, 700)
  };
  Arcade.sfx = name => {
    if (muted) return;
    const fn = SFX[name];
    if (fn) { try { fn(); } catch (e) { /* ignore */ } }
  };
  Arcade.setMuted = m => { muted = !!m; store.set('muted', muted); };
  Arcade.isMuted = () => muted;

  // unlock audio on the first gesture
  const unlock = () => {
    unlockAudio();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  /* ---------------- shell ---------------- */
  let active = null;
  let homeFilter = 'All';
  let homeQuery = '';

  const CATS = ['All', '2P', 'Action', 'Party', 'Puzzle', 'Brain', 'Classics', 'Cards', 'Sports'];

  function bestOf(game) {
    return store.get('best:' + game.id, null);
  }
  function fmtBest(game, value) {
    if (value == null) return null;
    return game.fmtBest ? game.fmtBest(value) : String(value);
  }
  function isBetter(game, value, best) {
    if (best == null) return true;
    return game.lowerIsBetter ? value < best : value > best;
  }

  function goHome() {
    destroyActive();
    const screen = document.getElementById('screen');
    screen.classList.remove('playing');
    renderHome();
  }

  function destroyActive() {
    if (!active) return;
    const a = active;
    active = null;
    if (a.instance && typeof a.instance.destroy === 'function') {
      try { a.instance.destroy(); } catch (e) { console.error(e); }
    }
    for (const fn of a.cleanups) {
      try { fn(); } catch (e) { /* ignore */ }
    }
    a.cleanups.length = 0;
  }

  function makeApi(state, hudEl, bestEl) {
    const cleanups = state.cleanups;
    const game = state.game;
    const api = {
      root: state.root,
      sfx: name => Arcade.sfx(name),
      tone,
      best: () => bestOf(game),
      submit(score) {
        const best = bestOf(game);
        if (isBetter(game, score, best)) {
          store.set('best:' + game.id, score);
          updateBest(game, bestEl);
          return true;
        }
        return false;
      },
      hud(html) { hudEl.innerHTML = html; },
      cleanup(fn) { cleanups.push(fn); },
      on(target, type, fn, opts) {
        target.addEventListener(type, fn, opts);
        cleanups.push(() => target.removeEventListener(type, fn, opts));
      },
      interval(fn, ms) {
        const id = setInterval(fn, ms);
        cleanups.push(() => clearInterval(id));
        return id;
      },
      timeout(fn, ms) {
        const id = setTimeout(fn, ms);
        cleanups.push(() => clearTimeout(id));
        return id;
      },
      canvas(w, h) {
        const wrap = Arcade.el('div', 'canvas-wrap');
        const el = document.createElement('canvas');
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        el.width = Math.round(w * dpr);
        el.height = Math.round(h * dpr);
        el.className = 'game-canvas';
        el.style.aspectRatio = w + ' / ' + h;
        const ctx = el.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        wrap.appendChild(el);
        state.root.appendChild(wrap);
        return { el, ctx, w, h, wrap };
      },
      loop(fn) {
        let raf = 0;
        let last = 0;
        let alive = true;
        const tick = t => {
          if (!alive) return;
          if (!last) last = t;
          let dt = (t - last) / 1000;
          last = t;
          if (dt > 0.05) dt = 0.05;
          try { fn(dt); } catch (e) { console.error(e); alive = false; return; }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        const handle = { stop() { alive = false; cancelAnimationFrame(raf); } };
        cleanups.push(() => handle.stop());
        return handle;
      },
      keys() {
        const downSet = new Set();
        const hitSet = new Set();
        const blocked = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
        const onDown = e => {
          if (blocked.includes(e.code)) e.preventDefault();
          if (!e.repeat) {
            downSet.add(e.code);
            hitSet.add(e.code);
          }
        };
        const onUp = e => { downSet.delete(e.code); };
        const onBlur = () => downSet.clear();
        window.addEventListener('keydown', onDown, { passive: false });
        window.addEventListener('keyup', onUp);
        window.addEventListener('blur', onBlur);
        cleanups.push(() => {
          window.removeEventListener('keydown', onDown);
          window.removeEventListener('keyup', onUp);
          window.removeEventListener('blur', onBlur);
        });
        return {
          down: code => downSet.has(code),
          hit: code => hitSet.has(code),
          any: () => (hitSet.size ? hitSet.values().next().value : null),
          press: code => { downSet.add(code); hitSet.add(code); },
          release: code => { downSet.delete(code); },
          end: () => hitSet.clear()
        };
      },
      onKey(fn) {
        const handler = e => fn(e);
        window.addEventListener('keydown', handler);
        cleanups.push(() => window.removeEventListener('keydown', handler));
      },
      pointer(view, handlers = {}) {
        const el = view.el;
        let activeId = null;
        const pos = e => {
          const r = el.getBoundingClientRect();
          return {
            x: (e.clientX - r.left) * (view.w / r.width),
            y: (e.clientY - r.top) * (view.h / r.height)
          };
        };
        const down = e => {
          e.preventDefault();
          activeId = e.pointerId;
          try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
          if (handlers.down) handlers.down(pos(e), e);
        };
        const move = e => { if (handlers.move) handlers.move(pos(e), e); };
        const up = e => {
          if (activeId === null || (e.pointerId != null && e.pointerId !== activeId)) return;
          activeId = null;
          if (handlers.up) handlers.up(pos(e), e);
        };
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('pointerleave', up);
        cleanups.push(() => {
          el.removeEventListener('pointerdown', down);
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', up);
          el.removeEventListener('pointercancel', up);
          el.removeEventListener('pointerleave', up);
        });
      },
      controls(keys, buttons) {
        if (!buttons || !buttons.length) return;
        const row = Arcade.el('div', 'touch-controls');
        for (const b of buttons) {
          const btn = Arcade.el('button', 'pad-btn', b.label);
          btn.type = 'button';
          btn.setAttribute('aria-label', b.aria || b.label);
          const press = e => { e.preventDefault(); keys.press(b.code); btn.classList.add('held'); };
          const release = () => { keys.release(b.code); btn.classList.remove('held'); };
          btn.addEventListener('pointerdown', press);
          btn.addEventListener('pointerup', release);
          btn.addEventListener('pointerleave', release);
          btn.addEventListener('pointercancel', release);
          btn.addEventListener('contextmenu', e => e.preventDefault());
          row.appendChild(btn);
        }
        state.root.appendChild(row);
        return row;
      }
    };
    return api;
  }

  function updateBest(game, bestEl) {
    if (game.noBest) {
      bestEl.style.display = 'none';
      return;
    }
    bestEl.style.display = '';
    const v = fmtBest(game, bestOf(game));
    if (v == null) {
      bestEl.className = 'game-best none';
      bestEl.innerHTML = '🏆 No best yet';
    } else {
      bestEl.className = 'game-best';
      bestEl.innerHTML = '🏆 Best: ' + v;
    }
  }

  function openGame(game) {
    if (!game) return;
    destroyActive();
    const screen = document.getElementById('screen');
    screen.classList.add('playing');
    screen.innerHTML = '';
    screen.scrollTop = 0;

    const view = Arcade.el('section', 'game-view');

    const toolbar = Arcade.el('div', 'game-toolbar');
    const back = Arcade.el('button', 'back-btn', '← Arcade');
    back.type = 'button';
    back.addEventListener('click', goHome);
    const title = Arcade.el('div', 'game-title', '<span class="g-emoji">' + game.emoji + '</span><h2>' + game.name + '</h2>');
    const bestEl = Arcade.el('div', 'game-best');
    const fs = Arcade.el('button', 'fs-btn', '⛶');
    fs.type = 'button';
    fs.title = 'Fullscreen';
    fs.setAttribute('aria-label', 'Fullscreen');
    fs.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    });
    toolbar.append(back, title, bestEl, fs);

    const hud = Arcade.el('div', 'game-hud');
    const stage = Arcade.el('div', 'stage');
    const root = Arcade.el('div', 'game-root');
    stage.appendChild(root);
    view.append(toolbar, hud, stage);
    screen.appendChild(view);

    const state = { game, cleanups: [], root, instance: null };
    active = state;
    updateBest(game, bestEl);

    const api = makeApi(state, hud, bestEl);
    try {
      state.instance = game.mount(root, api) || null;
    } catch (err) {
      console.error(err);
      root.innerHTML = '';
      const msg = Arcade.el('div', 'panel center-col');
      msg.innerHTML = '<h3>Well, that broke.</h3><p class="muted">' + String(err && err.message || err) + '</p>';
      const again = Arcade.el('button', 'btn', 'Try again');
      again.addEventListener('click', () => openGame(game));
      msg.appendChild(again);
      root.appendChild(msg);
    }
    if (document.activeElement && document.activeElement.blur && !root.contains(document.activeElement)) document.activeElement.blur();
  }

  function renderHome() {
    const screen = document.getElementById('screen');
    screen.innerHTML = '';

    const home = Arcade.el('section', 'home');
    const hero = Arcade.el('div', 'hero');
    hero.innerHTML =
      '<p class="eyebrow">' + Arcade.games.length + ' games · one page · all vibes</p>' +
      '<h1>Pick your <em>poison</em>.</h1>' +
      '<p class="sub">Tiny arcade classics and fresh little obsessions. Everything runs instantly, saves your best scores, and plays nice on a keyboard or a phone. No installs. No nonsense.</p>';
    home.appendChild(hero);

    const filters = Arcade.el('div', 'filters');
    const chips = Arcade.el('div', 'chips');
    const search = document.createElement('input');
    search.className = 'search';
    search.type = 'search';
    search.placeholder = 'Search games…';
    search.value = homeQuery;
    search.setAttribute('aria-label', 'Search games');

    const grid = Arcade.el('div', 'game-grid');

    const paint = () => {
      chips.innerHTML = '';
      for (const cat of CATS) {
        const chip = Arcade.el('button', 'chip' + (homeFilter === cat ? ' active' : ''), cat);
        chip.type = 'button';
        chip.addEventListener('click', () => { homeFilter = cat; paint(); });
        chips.appendChild(chip);
      }
      grid.innerHTML = '';
      const q = homeQuery.trim().toLowerCase();
      const games = Arcade.games.filter(g =>
        (homeFilter === 'All' || g.cat === homeFilter) &&
        (!q || (g.name + ' ' + g.blurb + ' ' + g.cat).toLowerCase().includes(q))
      );
      if (!games.length) {
        grid.appendChild(Arcade.el('div', 'empty-state', 'Nothing here. Try another search?'));
      }
      for (const g of games) {
        const card = Arcade.el('button', 'game-card');
        card.type = 'button';
        card.style.setProperty('--glow', g.glow || 'var(--violet)');
        const best = fmtBest(g, bestOf(g));
        card.innerHTML =
          '<span class="emoji">' + g.emoji + '</span>' +
          '<h3>' + g.name + '</h3>' +
          '<p>' + g.blurb + '</p>' +
          '<div class="meta"><span class="tag">' + g.cat + '</span>' +
          (best != null ? '<span class="best-pill">🏆 ' + best + '</span>' : '') +
          '</div>';
        card.addEventListener('click', () => openGame(g));
        grid.appendChild(card);
      }
    };

    search.addEventListener('input', () => { homeQuery = search.value; paint(); });
    filters.append(chips, search);
    home.append(filters, grid);
    screen.appendChild(home);
    paint();
    search.value = homeQuery;
  }

  Arcade.openGame = id => {
    const game = Arcade.games.find(g => g.id === id);
    if (game) openGame(game);
  };

  Arcade.boot = function () {
    document.getElementById('brand').addEventListener('click', goHome);

    const muteBtn = document.getElementById('mute-btn');
    const paintMute = () => {
      muteBtn.textContent = muted ? '🔇' : '🔊';
      muteBtn.classList.toggle('off', muted);
    };
    paintMute();
    muteBtn.addEventListener('click', () => {
      Arcade.setMuted(!muted);
      paintMute();
      if (!muted) Arcade.sfx('click');
    });

    document.getElementById('random-btn').addEventListener('click', () => {
      if (!Arcade.games.length) return;
      openGame(Arcade.pick(Arcade.games));
    });

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && active) {
        e.preventDefault();
        goHome();
      }
    });

    renderHome();
  };
})();
