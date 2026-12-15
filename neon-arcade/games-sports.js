/* NEON ARCADE — sports */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     DARTS
     ============================================================ */
  A.register({
    id: 'darts',
    name: 'Darts',
    emoji: '🎯',
    cat: 'Sports',
    blurb: 'Aim, charge, release. The wind has other plans.',
    glow: '#34d399',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 560, H = 540, CX = 280, CY = 240;
      const SX = 280, SY = 500;
      const T = 0.65, GRAV = 520, WIND_K = 160, GUST = 0.35, POWER_PERIOD = 1.3;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
      const MAX_DARTS = 15;
      const DARK = '#191922', CREAM = '#e7dcc3', RED = '#dc2626', GREEN = '#15803d';

      let score, dartsLeft, marks, state, lastText, lastColor, time, newBest, ripple;
      let aim, chargeT, power, wind, flight;

      function hud() {
        api.hud('Score <b class="hud-score">' + score + '</b> · Darts left <b>' + dartsLeft + '</b>');
      }

      function reset() {
        score = 0;
        dartsLeft = MAX_DARTS;
        marks = [];
        state = 'ready';
        lastText = '';
        lastColor = '#8b93ad';
        time = 0;
        newBest = false;
        ripple = null;
        aim = { x: CX, y: CY };
        chargeT = 0;
        power = 0.5;
        wind = A.rand(-0.8, 0.8);
        flight = null;
        hud();
      }

      function powerAt(t) {
        const phase = (t % POWER_PERIOD) / (POWER_PERIOD / 2);
        return phase <= 1 ? phase : 2 - phase;
      }

      function pathFor(pw, windAcc) {
        const dx = aim.x - SX;
        const dy = Math.min(aim.y - SY, -70);
        const len = Math.hypot(dx, dy) || 1;
        const dirx = dx / len, diry = dy / len;
        const speed = 340 + pw * 520;
        const vx = dirx * speed, vy = diry * speed;
        return {
          vx, vy, windAcc,
          x: t => SX + vx * t + 0.5 * windAcc * t * t,
          y: t => SY + vy * t + 0.5 * GRAV * t * t
        };
      }

      function scoring(x, y) {
        const dx = x - CX, dy = y - CY;
        const dist = Math.hypot(dx, dy);
        if (dist > 194) return { val: 0, label: 'OFF BOARD' };
        if (dist <= 11) return { val: 50, label: 'BULLSEYE' };
        if (dist <= 24) return { val: 25, label: 'OUTER BULL' };
        const ang = Math.atan2(dy, dx) * 180 / Math.PI;
        const rel = ((ang + 99) % 360 + 360) % 360;
        const idx = Math.floor(rel / 18) % 20;
        const num = ORDER[idx];
        let mult = 1, prefix = '';
        if (dist >= 92 && dist <= 110) { mult = 3; prefix = 'TRIPLE '; }
        else if (dist >= 174 && dist <= 194) { mult = 2; prefix = 'DOUBLE '; }
        return { val: num * mult, label: prefix + num };
      }

      function throwNow() {
        if (state !== 'charging') return;
        const pw = powerAt(chargeT);
        power = pw;
        const gust = A.rand(-GUST, GUST);
        const path = pathFor(pw, (wind + gust) * WIND_K);
        flight = { t: 0, path, trail: [] };
        state = 'flight';
        dartsLeft--;
        api.sfx('whoosh');
        hud();
      }

      function land() {
        const x = flight.path.x(T), y = flight.path.y(T);
        const hit = scoring(x, y);
        score += hit.val;
        marks.push({ x, y, val: hit.val });
        ripple = { x, y, t: 0.45, val: hit.val };
        lastText = hit.label + '  ·  +' + hit.val;
        lastColor = hit.val === 0 ? '#64748b' : hit.val >= 40 ? '#fbbf24' : hit.val >= 20 ? '#34d399' : '#e2e8f0';
        api.sfx(hit.val >= 40 ? 'coin' : hit.val > 0 ? 'pop' : 'move');
        flight = null;
        state = 'settle';
        hud();
        api.timeout(() => {
          if (dartsLeft <= 0) {
            state = 'over';
            api.sfx('win');
            newBest = api.submit(score);
          } else {
            state = 'aim';
            wind = A.rand(-0.8, 0.8);
          }
        }, 850);
      }

      const rad = d => d * Math.PI / 180;

      function sector(r0, r1, a0, a1, fill) {
        ctx.beginPath();
        ctx.arc(CX, CY, r1, a0, a1);
        ctx.arc(CX, CY, r0, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      }

      function dartMark(m) {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.strokeStyle = m.val === 0 ? '#64748b' : '#f8fafc';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-7, -7); ctx.lineTo(5, 5); ctx.stroke();
        ctx.fillStyle = m.val >= 40 ? '#fbbf24' : m.val > 0 ? '#22d3ee' : '#64748b';
        ctx.beginPath();
        ctx.moveTo(5, 5); ctx.lineTo(12, 1); ctx.lineTo(9, 9); ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      function reticle(x, y, color, alpha) {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 16, y); ctx.lineTo(x - 6, y);
        ctx.moveTo(x + 6, y); ctx.lineTo(x + 16, y);
        ctx.moveTo(x, y - 16); ctx.lineTo(x, y - 6);
        ctx.moveTo(x, y + 6); ctx.lineTo(x, y + 16);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      api.pointer(view, {
        down: p => {
          if (state === 'ready') {
            state = 'charging';
            chargeT = 0;
            aim = { x: A.clamp(p.x, 16, W - 16), y: A.clamp(p.y, 16, SY - 60) };
            api.sfx('click');
            return;
          }
          if (state === 'over') { reset(); return; }
          if (state === 'aim') {
            state = 'charging';
            chargeT = 0;
            aim = { x: A.clamp(p.x, 16, W - 16), y: A.clamp(p.y, 16, SY - 60) };
            api.sfx('click');
          }
        },
        move: p => {
          if (state === 'aim' || state === 'charging') {
            aim = { x: A.clamp(p.x, 16, W - 16), y: A.clamp(p.y, 16, SY - 60) };
          }
        },
        up: () => {
          if (state === 'charging') throwNow();
        }
      });

      reset();

      api.loop(dt => {
        time += dt;
        if (ripple) { ripple.t -= dt; if (ripple.t <= 0) ripple = null; }

        if (state === 'charging') {
          chargeT += dt;
          power = powerAt(chargeT);
        }

        if (flight) {
          flight.t += dt;
          const tt = Math.min(flight.t, T);
          flight.trail.push({ x: flight.path.x(tt), y: flight.path.y(tt) });
          if (flight.trail.length > 16) flight.trail.shift();
          if (flight.t >= T) land();
        }

        if ((state === 'ready' || state === 'over') && (keys.hit('Space') || keys.hit('Enter'))) {
          if (state === 'over') reset(); else state = 'aim';
        }

        /* ---------- draw ---------- */
        const bg = ctx.createRadialGradient(CX, CY, 40, CX, CY, 520);
        bg.addColorStop(0, '#101a24');
        bg.addColorStop(1, '#05080d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // board
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.7)';
        ctx.shadowBlur = 40;
        ctx.fillStyle = '#0b0b11';
        ctx.beginPath(); ctx.arc(CX, CY, 200, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(52,211,153,0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(CX, CY, 200, 0, Math.PI * 2); ctx.stroke();

        for (let i = 0; i < 20; i++) {
          const a0 = rad(-99 + i * 18);
          const a1 = rad(-81 + i * 18);
          sector(24, 92, a0, a1, i % 2 ? CREAM : DARK);
          sector(92, 110, a0, a1, i % 2 ? RED : GREEN);
          sector(110, 174, a0, a1, i % 2 ? CREAM : DARK);
          sector(174, 194, a0, a1, i % 2 ? RED : GREEN);
        }

        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 20; i++) {
          const a = rad(-99 + i * 18);
          ctx.beginPath();
          ctx.moveTo(CX + Math.cos(a) * 24, CY + Math.sin(a) * 24);
          ctx.lineTo(CX + Math.cos(a) * 194, CY + Math.sin(a) * 194);
          ctx.stroke();
        }
        for (const r of [24, 92, 110, 174, 194]) {
          ctx.beginPath(); ctx.arc(CX, CY, r, 0, Math.PI * 2); ctx.stroke();
        }

        ctx.fillStyle = GREEN;
        ctx.beginPath(); ctx.arc(CX, CY, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = RED;
        ctx.beginPath(); ctx.arc(CX, CY, 11, 0, Math.PI * 2); ctx.fill();

        ctx.textAlign = 'center';
        ctx.font = '800 14px "Segoe UI", sans-serif';
        for (let i = 0; i < 20; i++) {
          const a = rad(-90 + i * 18);
          ctx.fillStyle = 'rgba(226,232,240,0.85)';
          ctx.fillText(String(ORDER[i]), CX + Math.cos(a) * 207, CY + Math.sin(a) * 207 + 5);
        }
        ctx.textAlign = 'left';

        for (const m of marks) dartMark(m);

        // aim preview
        if (state === 'aim' || state === 'charging') {
          const pw = state === 'charging' ? power : 0.5;
          const base = pathFor(pw, wind * WIND_K);
          const hi = pathFor(pw, (wind + GUST) * WIND_K);
          const lo = pathFor(pw, (wind - GUST) * WIND_K);

          ctx.setLineDash([2, 7]);
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(251,191,36,0.28)';
          for (const path of [hi, lo]) {
            ctx.beginPath();
            for (let i = 0; i <= 24; i++) {
              const t = T * i / 24;
              if (i) ctx.lineTo(path.x(t), path.y(t)); else ctx.moveTo(path.x(t), path.y(t));
            }
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(34,211,238,0.65)';
          ctx.beginPath();
          for (let i = 0; i <= 24; i++) {
            const t = T * i / 24;
            if (i) ctx.lineTo(base.x(t), base.y(t)); else ctx.moveTo(base.x(t), base.y(t));
          }
          ctx.stroke();
          ctx.setLineDash([]);

          reticle(base.x(T), base.y(T), '#22d3ee', 0.9);
          reticle(hi.x(T), hi.y(T), '#fbbf24', 0.35);
          reticle(lo.x(T), lo.y(T), '#fbbf24', 0.35);

          // crosshair at aim
          ctx.strokeStyle = 'rgba(34,211,238,0.55)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(aim.x, aim.y, 13, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(aim.x - 20, aim.y); ctx.lineTo(aim.x - 15, aim.y);
          ctx.moveTo(aim.x + 15, aim.y); ctx.lineTo(aim.x + 20, aim.y);
          ctx.moveTo(aim.x, aim.y - 20); ctx.lineTo(aim.x, aim.y - 15);
          ctx.moveTo(aim.x, aim.y + 15); ctx.lineTo(aim.x, aim.y + 20);
          ctx.stroke();
        }

        // flight
        if (flight) {
          for (let i = 0; i < flight.trail.length; i++) {
            const tr = flight.trail[i];
            ctx.globalAlpha = (i / flight.trail.length) * 0.4;
            ctx.fillStyle = '#a5f3fc';
            ctx.beginPath(); ctx.arc(tr.x, tr.y, 3, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
          const tt = Math.min(flight.t, T);
          const fx = flight.path.x(tt), fy = flight.path.y(tt);
          const vx = flight.path.vx + flight.path.windAcc * tt;
          const vy = flight.path.vy + GRAV * tt;
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(Math.atan2(vy, vx));
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(-9, -1, 13, 2);
          ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-1, -4); ctx.lineTo(-1, 4); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath(); ctx.moveTo(-8, -1); ctx.lineTo(-14, -6); ctx.lineTo(-11, 0); ctx.lineTo(-14, 6); ctx.lineTo(-8, 1); ctx.closePath(); ctx.fill();
          ctx.restore();
        }

        if (ripple) {
          ctx.strokeStyle = ripple.val >= 40 ? 'rgba(251,191,36,' + ripple.t * 2 + ')' : 'rgba(34,211,238,' + ripple.t * 2 + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ripple.x, ripple.y, (0.45 - ripple.t) * 70 + 6, 0, Math.PI * 2);
          ctx.stroke();
        }

        // throw line
        ctx.strokeStyle = 'rgba(139,147,173,0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(120, SY + 8); ctx.lineTo(W - 120, SY + 8); ctx.stroke();
        ctx.fillStyle = 'rgba(34,211,238,0.8)';
        ctx.beginPath(); ctx.arc(SX, SY, 5, 0, Math.PI * 2); ctx.fill();

        // wind gauge
        ctx.fillStyle = 'rgba(139,147,173,0.85)';
        ctx.font = '800 10px "Segoe UI", sans-serif';
        ctx.fillText('WIND', 20, 26);
        const strength = Math.abs(wind);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '900 18px "Segoe UI", sans-serif';
        ctx.fillText(wind >= 0 ? '→' : '←', 20, 48);
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = i < Math.round(strength * 5) ? (strength > 0.6 ? '#fb7185' : '#22d3ee') : 'rgba(255,255,255,0.12)';
          A.roundRect(ctx, 42 + i * 9, 34, 6, 12, 2);
          ctx.fill();
        }
        if (strength < 0.08) {
          ctx.fillStyle = 'rgba(139,147,173,0.7)';
          ctx.font = '700 9px "Segoe UI", sans-serif';
          ctx.fillText('CALM', 42, 58);
        }

        // power meter
        const MX = 516, MY = 140, MH = 260, MW = 12;
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        A.roundRect(ctx, MX, MY, MW, MH, 6); ctx.fill();
        const shown = (state === 'aim' || state === 'ready') ? 0.5 : power;
        const pg = ctx.createLinearGradient(0, MY + MH, 0, MY);
        pg.addColorStop(0, '#22d3ee');
        pg.addColorStop(0.6, '#fbbf24');
        pg.addColorStop(1, '#fb7185');
        ctx.fillStyle = pg;
        A.roundRect(ctx, MX, MY + MH * (1 - shown), MW, MH * shown, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        A.roundRect(ctx, MX, MY, MW, MH, 6); ctx.stroke();
        ctx.save();
        ctx.translate(MX + MW / 2, MY - 16);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = 'rgba(139,147,173,0.8)';
        ctx.font = '800 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('POWER', 0, 0);
        ctx.restore();
        ctx.textAlign = 'left';

        if (lastText) {
          ctx.textAlign = 'center';
          ctx.fillStyle = lastColor;
          ctx.font = '800 17px "Segoe UI", sans-serif';
          ctx.fillText(lastText, W / 2, H - 16);
          ctx.textAlign = 'left';
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(4,7,11,0.65)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#6ee7b7';
          ctx.font = '900 44px "Segoe UI", sans-serif';
          ctx.fillText('DARTS', W / 2, H / 2 - 50);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Move to aim. Hold to charge power. Release to throw.', W / 2, H / 2 - 8);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '700 14px "Segoe UI", sans-serif';
          ctx.fillText('The wind pushes the dart. Gusts do the rest.', W / 2, H / 2 + 18);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to start · 15 darts', W / 2, H / 2 + 56);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,7,11,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 42px "Segoe UI", sans-serif';
          ctx.fillText(score + ' PTS', W / 2, H / 2 - 18);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 18px "Segoe UI", sans-serif';
          ctx.fillText('Average ' + (score / MAX_DARTS).toFixed(1) + ' per dart', W / 2, H / 2 + 18);
          if (newBest) {
            ctx.fillStyle = '#34d399';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 46);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to throw again', W / 2, H / 2 + 82);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     BOWLING
     ============================================================ */
  A.register({
    id: 'bowling',
    name: 'Bowling',
    emoji: '🎳',
    cat: 'Sports',
    blurb: 'Aim, power, pray. Five frames of pin chaos.',
    glow: '#f97316',
    fmtBest: v => v + ' pins',
    mount(root, api) {
      const W = 480, H = 560;
      const LANE_L = 120, LANE_R = 360, LANE_W = LANE_R - LANE_L;
      const FOUL_Y = 490, DECK_Y = 190;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let pins, frame, ball, total, state, aimPos, aimDir, aim, powerPos, powerDir, power;
      let rollT, knockedThisRoll, message, msgT, time, newBest, trail, oil;

      function rack() {
        pins = [];
        const rows = [
          [240, 150],
          [227, 176], [253, 176],
          [214, 202], [240, 202], [266, 202],
          [201, 228], [227, 228], [253, 228], [279, 228]
        ];
        for (const [x, y] of rows) pins.push({ x, y, standing: true, rot: 0, rotTarget: 0, fade: 1 });
      }

      function hud() {
        api.hud('Frame <b class="hud-score">' + Math.min(frame, 5) + '/5</b> · Ball <b>' + ball + '</b> · Score <b>' + total + '</b>');
      }

      function reset() {
        rack();
        frame = 1;
        ball = 1;
        total = 0;
        state = 'ready';
        aimPos = 0.5;
        aimDir = 1;
        aim = 0.5;
        powerPos = 0;
        powerDir = 1;
        power = 0;
        rollT = 0;
        knockedThisRoll = 0;
        message = '';
        msgT = 0;
        time = 0;
        newBest = false;
        trail = [];
        oil = A.rand(-1, 1);
        hud();
      }

      function rerollOil() {
        oil = A.rand(-1, 1);
      }

      function setMessage(text) {
        message = text;
        msgT = 1.6;
      }

      function impact() {
        const aimX = LANE_L + aim * LANE_W;
        const finalX = aimX + oil * 42 + A.rand(-5, 5);
        const standingBefore = pins.filter(p => p.standing).length;
        const knock = p => {
          if (!p.standing) return;
          p.standing = false;
          p.rotTarget = (Math.random() < 0.5 ? -1 : 1) * A.rand(1.1, 1.9);
        };
        for (const p of pins) {
          if (p.standing && Math.abs(p.x - finalX) < 22 + power * 22) knock(p);
        }
        // pin chain reactions
        for (let pass = 0; pass < 2; pass++) {
          for (const p of pins) {
            if (!p.standing) continue;
            const nearFallen = pins.some(q => !q.standing && Math.hypot(p.x - q.x, p.y - q.y) < 27);
            if (nearFallen && Math.random() < 0.45) knock(p);
          }
        }
        knockedThisRoll = standingBefore - pins.filter(p => p.standing).length;
        const allDown = pins.every(p => !p.standing);
        if (!knockedThisRoll) setMessage('GUTTER!');
        else if (allDown) setMessage(ball === 1 ? 'STRIKE!' : 'SPARE!');
        else setMessage(knockedThisRoll + ' PIN' + (knockedThisRoll === 1 ? '' : 'S'));
        api.sfx(knockedThisRoll ? 'boom' : 'move');
        state = 'settle';
        api.timeout(resolve, 1050);
      }

      function nextFrame() {
        frame++;
        ball = 1;
        rack();
        aim = 0.5;
        rerollOil();
        if (frame > 5) {
          state = 'over';
          api.sfx('win');
          newBest = api.submit(total);
        } else {
          state = 'aim';
          aimPos = 0;
          aimDir = 1;
        }
        hud();
      }

      function resolve() {
        total += knockedThisRoll;
        hud();
        if (pins.every(p => !p.standing)) { nextFrame(); return; }
        if (ball === 1) {
          ball = 2;
          state = 'aim';
          aimPos = 0;
          aimDir = 1;
          message = '';
          rerollOil();
          hud();
        } else {
          nextFrame();
        }
      }

      api.pointer(view, {
        down: () => {
          if (state === 'ready') { state = 'aim'; return; }
          if (state === 'over') { reset(); return; }
          if (state === 'aim') {
            aim = aimPos;
            state = 'power';
            powerPos = 0;
            powerDir = 1;
            return;
          }
          if (state === 'power') {
            power = powerPos;
            state = 'roll';
            rollT = 0;
            trail = [];
            api.sfx('whoosh');
          }
        }
      });

      reset();

      api.loop(dt => {
        time += dt;
        msgT = Math.max(0, msgT - dt);

        if (state === 'aim') {
          aimPos += aimDir * dt * 1.05;
          if (aimPos >= 1) { aimPos = 1; aimDir = -1; }
          if (aimPos <= 0) { aimPos = 0; aimDir = 1; }
        }
        if (state === 'power') {
          powerPos += powerDir * dt * 1.55;
          if (powerPos >= 1) { powerPos = 1; powerDir = -1; }
          if (powerPos <= 0) { powerPos = 0; powerDir = 1; }
        }
        if (state === 'roll') {
          rollT = Math.min(1, rollT + dt / 1.15);
          if (rollT >= 1) impact();
        }

        for (const p of pins) {
          p.rot += (p.rotTarget - p.rot) * Math.min(1, dt * 9);
          if (!p.standing) p.fade = Math.max(0.55, p.fade - dt * 0.08);
        }
        if ((state === 'ready' || state === 'over') && (keys.hit('Space') || keys.hit('Enter'))) {
          if (state === 'over') reset(); else state = 'aim';
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0d1018');
        bg.addColorStop(1, '#05070c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // lane
        const laneG = ctx.createLinearGradient(LANE_L, 0, LANE_R, 0);
        laneG.addColorStop(0, '#7c4a1e');
        laneG.addColorStop(0.5, '#b5793a');
        laneG.addColorStop(1, '#7c4a1e');
        ctx.fillStyle = laneG;
        ctx.fillRect(LANE_L, 80, LANE_W, 440);
        // gutters
        ctx.fillStyle = '#10131d';
        ctx.fillRect(LANE_L - 18, 80, 18, 440);
        ctx.fillRect(LANE_R, 80, 18, 440);
        // board seams
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 10; i++) {
          const x = LANE_L + (LANE_W / 10) * i;
          ctx.beginPath(); ctx.moveTo(x, 80); ctx.lineTo(x, 520); ctx.stroke();
        }
        // arrows
        ctx.fillStyle = 'rgba(70,40,15,0.55)';
        for (let i = -3; i <= 3; i++) {
          const x = 240 + i * 26;
          ctx.beginPath();
          ctx.moveTo(x, 430);
          ctx.lineTo(x - 6, 446);
          ctx.lineTo(x + 6, 446);
          ctx.closePath();
          ctx.fill();
        }
        // foul line
        ctx.fillStyle = 'rgba(251,191,36,0.5)';
        ctx.fillRect(LANE_L, FOUL_Y + 8, LANE_W, 3);
        // pin deck
        const dg = ctx.createLinearGradient(0, 90, 0, 250);
        dg.addColorStop(0, 'rgba(10,10,16,0.55)');
        dg.addColorStop(1, 'rgba(10,10,16,0)');
        ctx.fillStyle = dg;
        ctx.fillRect(LANE_L, 90, LANE_W, 170);

        // pins
        for (const p of pins) {
          ctx.save();
          ctx.translate(p.x, p.y + 16);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.fade;
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath(); ctx.ellipse(0, -14, 7, 15, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(0, -29, 5.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-5.5, -24, 11, 3.5);
          ctx.fillRect(-5, -19, 10, 2.5);
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.beginPath(); ctx.ellipse(2, -12, 3, 11, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        // ball
        if (state === 'roll' || state === 'settle') {
          const t = state === 'roll' ? rollT : 1;
          const bx = A.lerp(240, LANE_L + aim * LANE_W, t) + oil * 42 * t * t;
          const by = A.lerp(FOUL_Y, DECK_Y, t);
          if (state === 'roll') trail.push({ x: bx, y: by });
          if (trail.length > 10) trail.shift();
          for (let i = 0; i < trail.length; i++) {
            ctx.globalAlpha = i / trail.length * 0.25;
            ctx.fillStyle = '#f97316';
            ctx.beginPath(); ctx.arc(trail[i].x, trail[i].y, 10, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
          const bg2 = ctx.createRadialGradient(bx - 4, by - 4, 2, bx, by, 13);
          bg2.addColorStop(0, '#fdba74');
          bg2.addColorStop(0.5, '#f97316');
          bg2.addColorStop(1, '#7c2d12');
          ctx.fillStyle = bg2;
          ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(30,10,0,0.7)';
          ctx.beginPath(); ctx.arc(bx - 3, by - 3, 2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(bx + 2, by - 4, 2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(bx, by + 2, 2, 0, Math.PI * 2); ctx.fill();
        } else if (state !== 'over') {
          // waiting ball
          ctx.fillStyle = '#f97316';
          ctx.beginPath(); ctx.arc(240, FOUL_Y + 26, 12, 0, Math.PI * 2); ctx.fill();
        }

        // aim / hook preview
        if (state === 'aim' || state === 'power') {
          const markerX = LANE_L + (state === 'aim' ? aimPos : aim) * LANE_W;
          ctx.fillStyle = 'rgba(251,191,36,0.95)';
          ctx.beginPath();
          ctx.moveTo(markerX, 460);
          ctx.lineTo(markerX - 9, 476);
          ctx.lineTo(markerX + 9, 476);
          ctx.closePath();
          ctx.fill();

          const aimX = LANE_L + (state === 'aim' ? aimPos : aim) * LANE_W;
          const drawHook = (oilVal, alpha) => {
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = '#fbbf24';
            ctx.setLineDash([5, 7]);
            ctx.beginPath();
            for (let i = 0; i <= 20; i++) {
              const t = i / 20;
              const hx = A.lerp(240, aimX, t) + oilVal * 42 * t * t;
              const hy = A.lerp(FOUL_Y, DECK_Y, t);
              if (i) ctx.lineTo(hx, hy); else ctx.moveTo(hx, hy);
            }
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.globalAlpha = 1;
          };
          drawHook(oil + 0.35, 0.14);
          drawHook(oil - 0.35, 0.14);
          drawHook(oil, 0.5);
        }

        // lane oil gauge
        ctx.fillStyle = 'rgba(139,147,173,0.85)';
        ctx.font = '800 10px "Segoe UI", sans-serif';
        ctx.fillText('LANE OIL', 22, 200);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '900 18px "Segoe UI", sans-serif';
        ctx.fillText(oil >= 0 ? '→' : '←', 22, 223);
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = i < Math.round(Math.abs(oil) * 5) ? '#fbbf24' : 'rgba(255,255,255,0.12)';
          A.roundRect(ctx, 44 + i * 9, 208, 6, 12, 2);
          ctx.fill();
        }

        // power meter
        if (state === 'power') {
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          A.roundRect(ctx, 90, 540, 300, 10, 5); ctx.fill();
          const pg = ctx.createLinearGradient(90, 0, 390, 0);
          pg.addColorStop(0, '#22d3ee');
          pg.addColorStop(0.6, '#fbbf24');
          pg.addColorStop(1, '#fb7185');
          ctx.fillStyle = pg;
          A.roundRect(ctx, 90, 540, 300 * powerPos, 10, 5); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillRect(90 + 300 * powerPos - 1.5, 534, 3, 22);
        }

        // state label
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(139,147,173,0.8)';
        ctx.font = '800 12px "Segoe UI", sans-serif';
        const label = state === 'aim' ? 'CLICK TO SET AIM' : state === 'power' ? 'CLICK TO SET POWER' : state === 'roll' || state === 'settle' ? 'ROLLING…' : '';
        if (label) ctx.fillText(label, W / 2, 45);

        if (msgT > 0 && message) {
          ctx.fillStyle = message === 'STRIKE!' || message === 'SPARE!' ? '#fbbf24' : '#e2e8f0';
          ctx.font = '900 24px "Segoe UI", sans-serif';
          ctx.fillText(message, W / 2, 105);
        }
        ctx.textAlign = 'left';

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(4,6,10,0.66)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fdba74';
          ctx.font = '900 42px "Segoe UI", sans-serif';
          ctx.fillText('BOWLING', W / 2, H / 2 - 40);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Set your aim, then your power. Five frames.', W / 2, H / 2);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to start', W / 2, H / 2 + 40);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,6,10,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fdba74';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText(total + ' PINS', W / 2, H / 2 - 20);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 18px "Segoe UI", sans-serif';
          ctx.fillText('Out of 50. A true lane legend.', W / 2, H / 2 + 16);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 44);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to bowl again', W / 2, H / 2 + 80);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });
})();
