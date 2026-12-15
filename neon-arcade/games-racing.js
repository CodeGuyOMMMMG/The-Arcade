/* NEON ARCADE — racing, dirt biking & flying */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     DRIFT RING (2P)
     ============================================================ */
  A.register({
    id: 'drift-ring',
    name: 'Drift Ring',
    emoji: '🏎️',
    cat: '2P',
    blurb: 'Two cars, one donut track, infinite skids. First to 3 laps.',
    glow: '#f472b6',
    noBest: true,
    mount(root, api) {
      const W = 640, H = 440, CX = 320, CY = 220, OUT = 198, INN = 106, MID = (OUT + INN) / 2;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const CAR_R = 12;

      let p1, p2, state, countT, winner, time, skids, bonkT;

      function makeCar(theta, color) {
        return {
          x: CX + Math.cos(theta) * MID,
          y: CY + Math.sin(theta) * MID,
          angle: theta + Math.PI / 2,
          vx: 0, vy: 0, color,
          laps: 0, progress: 0, prevAngle: theta, skidT: 0
        };
      }

      function hud() {
        api.hud('P1 <b class="hud-score">' + p1.laps + '/3</b> · P2 <b>' + p2.laps + '/3</b> · First to 3 laps');
      }

      function reset() {
        p1 = makeCar(0, '#22d3ee');
        p2 = makeCar(Math.PI, '#f472b6');
        state = 'ready';
        countT = 0;
        winner = null;
        time = 0;
        skids = [];
        bonkT = 0;
        hud();
      }

      function drive(car, up, down, left, right, drift, dt) {
        const steer = (right ? 1 : 0) - (left ? 1 : 0);
        const speedNow = Math.hypot(car.vx, car.vy);
        const fwdNow = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
        const dirSign = fwdNow < -5 ? -1 : 1;
        car.angle += steer * 2.9 * dt * A.clamp(speedNow / 150, 0, 1) * dirSign;

        const cos = Math.cos(car.angle), sin = Math.sin(car.angle);
        let fwd = car.vx * cos + car.vy * sin;
        let lat = -car.vx * sin + car.vy * cos;

        if (up) fwd += 340 * dt;
        if (down) fwd -= 270 * dt;
        fwd = A.clamp(fwd, -160, 360);
        fwd *= Math.exp(-0.45 * dt);
        lat *= Math.exp(-(drift ? 1.6 : 7.2) * dt);

        car.vx = cos * fwd - sin * lat;
        car.vy = sin * fwd + cos * lat;
        car.x += car.vx * dt;
        car.y += car.vy * dt;

        if (Math.abs(lat) > 45 && Math.abs(fwd) > 90) {
          car.skidT -= dt;
          if (car.skidT <= 0) {
            car.skidT = 0.03;
            skids.push({ x: car.x - Math.cos(car.angle) * 10, y: car.y - Math.sin(car.angle) * 10, a: car.angle, life: 2.4, color: car.color });
            if (skids.length > 520) skids.shift();
          }
        }
      }

      function walls(car) {
        const dx = car.x - CX, dy = car.y - CY;
        const d = Math.hypot(dx, dy) || 1;
        const nx = dx / d, ny = dy / d;
        let hit = false;
        if (d > OUT - CAR_R) {
          car.x = CX + nx * (OUT - CAR_R);
          car.y = CY + ny * (OUT - CAR_R);
          const vn = car.vx * nx + car.vy * ny;
          if (vn > 0) { car.vx -= 1.4 * vn * nx; car.vy -= 1.4 * vn * ny; }
          hit = true;
        }
        if (d < INN + CAR_R) {
          car.x = CX + nx * (INN + CAR_R);
          car.y = CY + ny * (INN + CAR_R);
          const vn = car.vx * nx + car.vy * ny;
          if (vn < 0) { car.vx -= 1.4 * vn * nx; car.vy -= 1.4 * vn * ny; }
          hit = true;
        }
        if (hit) {
          car.vx *= 0.92; car.vy *= 0.92;
          if (bonkT <= 0) { api.sfx('hit'); bonkT = 0.18; }
        }
      }

      function carCollision() {
        const dx = p2.x - p1.x, dy = p2.y - p1.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const min = CAR_R * 2;
        if (d >= min) return;
        const nx = dx / d, ny = dy / d;
        const ov = (min - d) / 2;
        p1.x -= nx * ov; p1.y -= ny * ov;
        p2.x += nx * ov; p2.y += ny * ov;
        const v1n = p1.vx * nx + p1.vy * ny;
        const v2n = p2.vx * nx + p2.vy * ny;
        if (v1n - v2n > 0) {
          const diff = v2n - v1n;
          p1.vx += diff * nx; p1.vy += diff * ny;
          p2.vx -= diff * nx; p2.vy -= diff * ny;
          if (bonkT <= 0) { api.sfx('bonk'); bonkT = 0.2; }
        }
      }

      function progress(car) {
        const th = Math.atan2(car.y - CY, car.x - CX);
        let d = th - car.prevAngle;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        car.prevAngle = th;
        car.progress += d;
        if (car.progress >= Math.PI * 2) {
          car.progress -= Math.PI * 2;
          car.laps++;
          api.sfx('coin');
          hud();
          if (car.laps >= 3 && !winner) {
            winner = car;
            state = 'over';
            api.sfx('win');
          }
        }
        if (car.progress < -Math.PI * 2) car.progress += Math.PI * 2;
      }

      function drawCar(car) {
        ctx.save();
        ctx.translate(car.x, car.y);
        ctx.rotate(car.angle);
        ctx.fillStyle = '#0b0b12';
        ctx.fillRect(-11, -10, 8, 4);
        ctx.fillRect(-11, 6, 8, 4);
        ctx.fillRect(5, -10, 8, 4);
        ctx.fillRect(5, 6, 8, 4);
        ctx.shadowColor = car.color;
        ctx.shadowBlur = 16;
        const g = ctx.createLinearGradient(-14, 0, 14, 0);
        g.addColorStop(0, 'rgba(0,0,0,0.5)');
        g.addColorStop(0.45, car.color);
        g.addColorStop(1, '#f8fafc');
        ctx.fillStyle = g;
        A.roundRect(ctx, -14, -8, 28, 16, 5);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(5,8,15,0.6)';
        A.roundRect(ctx, -3, -6, 9, 12, 3);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(10, -5, 3, 4);
        ctx.fillRect(10, 1, 3, 4);
        ctx.restore();
      }

      reset();

      api.loop(dt => {
        time += dt;
        bonkT = Math.max(0, bonkT - dt);

        if (state === 'ready' && (keys.hit('Space') || keys.hit('Enter'))) {
          state = 'countdown';
          countT = 3.2;
        }
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        if (state === 'countdown') {
          countT -= dt;
          if (countT <= 0) { state = 'race'; api.sfx('win'); }
        }

        if (state === 'race') {
          drive(p1, keys.down('KeyW'), keys.down('KeyS'), keys.down('KeyA'), keys.down('KeyD'), keys.down('Space'), dt);
          drive(p2, keys.down('ArrowUp'), keys.down('ArrowDown'), keys.down('ArrowLeft'), keys.down('ArrowRight'), keys.down('Enter'), dt);
          walls(p1); walls(p2);
          carCollision();
          progress(p1); progress(p2);
        }

        for (const s of skids) s.life -= dt;
        skids = skids.filter(s => s.life > 0);

        /* ---------- draw ---------- */
        const bg = ctx.createRadialGradient(CX, CY, 50, CX, CY, 480);
        bg.addColorStop(0, '#150f24');
        bg.addColorStop(1, '#06040c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }

        // track annulus
        ctx.beginPath();
        ctx.arc(CX, CY, OUT, 0, Math.PI * 2);
        ctx.arc(CX, CY, INN, 0, Math.PI * 2, true);
        const tg = ctx.createRadialGradient(CX, CY, INN, CX, CY, OUT);
        tg.addColorStop(0, '#15151f');
        tg.addColorStop(0.5, '#20202e');
        tg.addColorStop(1, '#15151f');
        ctx.fillStyle = tg;
        ctx.fill('evenodd');

        ctx.save();
        ctx.shadowColor = 'rgba(244,114,182,0.5)';
        ctx.shadowBlur = 18;
        ctx.strokeStyle = 'rgba(244,114,182,0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(CX, CY, OUT, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(34,211,238,0.5)';
        ctx.beginPath(); ctx.arc(CX, CY, INN, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        // center dashed ring
        ctx.setLineDash([10, 18]);
        ctx.strokeStyle = 'rgba(255,255,255,0.10)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(CX, CY, MID, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);

        // infield
        ctx.fillStyle = 'rgba(139,92,246,0.08)';
        ctx.beginPath(); ctx.arc(CX, CY, INN - 10, 0, Math.PI * 2); ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(244,114,182,0.22)';
        ctx.font = '900 30px "Segoe UI", sans-serif';
        ctx.fillText('DRIFT', CX, CY - 4);
        ctx.fillStyle = 'rgba(34,211,238,0.22)';
        ctx.fillText('RING', CX, CY + 28);
        ctx.textAlign = 'left';

        // start line
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.75)' : 'rgba(10,10,16,0.8)';
          ctx.fillRect(CX + INN + 4 + i * 9, CY - 6, 9, 12);
        }

        // skids
        for (const s of skids) {
          ctx.globalAlpha = Math.min(0.5, s.life / 2.4 * 0.55);
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - Math.cos(s.a) * 8, s.y - Math.sin(s.a) * 8);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        drawCar(p1);
        drawCar(p2);

        // labels
        ctx.font = '800 12px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#22d3ee';
        ctx.fillText('P1', p1.x, p1.y - 18);
        ctx.fillStyle = '#f472b6';
        ctx.fillText('P2', p2.x, p2.y - 18);
        ctx.textAlign = 'left';

        if (state === 'countdown') {
          ctx.textAlign = 'center';
          const n = Math.ceil(countT - 0.2);
          ctx.fillStyle = n <= 1 ? '#34d399' : '#fbbf24';
          ctx.font = '900 110px "Segoe UI", sans-serif';
          ctx.fillText(n > 0 ? String(n) : 'GO!', W / 2, H / 2 + 38);
          ctx.textAlign = 'left';
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,3,10,0.68)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f9a8d4';
          ctx.font = '900 42px "Segoe UI", sans-serif';
          ctx.fillText('DRIFT RING', W / 2, H / 2 - 58);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Three laps around the donut. Drift to survive the corners.', W / 2, H / 2 - 20);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 13px "Segoe UI", sans-serif';
          ctx.fillText('P1  WASD  ·  Space handbrake', W / 2, H / 2 + 18);
          ctx.fillStyle = '#f472b6';
          ctx.fillText('P2  ARROWS  ·  Enter handbrake', W / 2, H / 2 + 42);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to race', W / 2, H / 2 + 76);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,3,10,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = winner === p1 ? '#22d3ee' : '#f472b6';
          ctx.font = '900 44px "Segoe UI", sans-serif';
          ctx.fillText(winner === p1 ? 'P1 WINS!' : 'P2 WINS!', W / 2, H / 2 - 24);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 20px "Segoe UI", sans-serif';
          ctx.fillText('Three laps of pure disrespect', W / 2, H / 2 + 16);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space for a rematch', W / 2, H / 2 + 52);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     DIRT BIKE
     ============================================================ */
  A.register({
    id: 'dirt-bike',
    name: 'Dirt Bike',
    emoji: '🏍️',
    cat: 'Sports',
    blurb: 'Boost the ramps, flip the air, stick the landing.',
    glow: '#f97316',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 640, H = 400;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const bike = { x: 120, y: 0, vy: 0, angle: 0, air: false, speed: 165, takeoff: 0, bonus: 0, prevGroundVy: 0 };
      let state, camera, dust, pops, orbs, nextOrbX, time, newBest;
      let boost, boosting, combo, comboT, shake;

      function groundY(wx) {
        let y = 300 + Math.sin(wx * 0.0032) * 38 + Math.sin(wx * 0.0087 + 2.1) * 16 + Math.sin(wx * 0.021 + 5.3) * 6;
        const seg = 850;
        const local = ((wx % seg) + seg) % seg;
        const ramp = Math.exp(-Math.pow((local - 430) / 52, 2));
        y -= ramp * 74;
        const kicker = Math.exp(-Math.pow((local - 690) / 34, 2));
        y -= kicker * 34;
        return y;
      }

      function slope(wx) {
        return (groundY(wx + 3) - groundY(wx - 3)) / 6;
      }

      function angDiff(a, b) {
        let d = (a - b) % (Math.PI * 2);
        if (d > Math.PI) d -= Math.PI * 2;
        if (d < -Math.PI) d += Math.PI * 2;
        return d;
      }

      function score() {
        return Math.floor((bike.x - 120) / 10) + bike.bonus;
      }

      function hud() {
        api.hud('Distance <b>' + Math.floor((bike.x - 120) / 10) + ' m</b> · Score <b class="hud-score">' + score() + '</b>' + (combo > 1 ? ' · Combo <b>x' + combo + '</b>' : ''));
      }

      function reset() {
        bike.x = 120;
        bike.y = groundY(120) - 20;
        bike.vy = 0;
        bike.angle = Math.atan(slope(120));
        bike.air = false;
        bike.speed = 165;
        bike.takeoff = bike.angle;
        bike.bonus = 0;
        bike.prevGroundVy = 0;
        state = 'ready';
        camera = 0;
        dust = [];
        pops = [];
        orbs = [];
        nextOrbX = 600;
        time = 0;
        newBest = false;
        boost = 60;
        boosting = false;
        combo = 1;
        comboT = 0;
        shake = 0;
        hud();
      }

      function crash() {
        if (state !== 'playing') return;
        state = 'over';
        combo = 1;
        api.sfx('lose');
        newBest = api.submit(score());
      }

      function doJump() {
        if (bike.air) return;
        bike.air = true;
        bike.vy = -560;
        bike.takeoff = bike.angle;
        api.sfx('jump');
      }

      function popup(text, color) {
        pops.push({ x: bike.x, y: bike.y - 54, text, life: 1.5, color: color || '#fbbf24' });
      }

      api.controls(keys, [
        { label: '◀', code: 'ArrowLeft', aria: 'Lean back' },
        { label: '▶', code: 'ArrowRight', aria: 'Lean forward' },
        { label: '⤒ JUMP', code: 'Space', aria: 'Jump' },
        { label: '⚡ BOOST', code: 'ShiftLeft', aria: 'Boost' }
      ]);
      api.pointer(view, {
        down: () => {
          if (state === 'ready') state = 'playing';
          else if (state === 'over') { reset(); state = 'playing'; }
          else if (state === 'playing') { keys.press('Space'); keys.release('Space'); }
        }
      });

      reset();

      api.loop(dt => {
        time += dt;
        shake = Math.max(0, shake - dt * 2.2);

        let consumed = false;
        if (state === 'ready' && (keys.hit('Space') || keys.hit('Enter') || keys.hit('ArrowUp') || keys.hit('KeyW'))) { state = 'playing'; consumed = true; }
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) { reset(); state = 'playing'; consumed = true; }

        if (state === 'playing') {
          const wantBoost = keys.down('ShiftLeft');
          boosting = wantBoost && boost > 0;
          if (boosting) boost = Math.max(0, boost - 30 * dt);
          else boost = Math.min(100, boost + 5.5 * dt);

          bike.speed = (165 + Math.min(150, bike.x * 0.0016)) * (boosting ? 1.55 : 1);
          bike.x += bike.speed * dt;

          const gy = groundY(bike.x) - 20;

          if (!bike.air) {
            const dy = gy - bike.y;
            if (gy > bike.y + 12) {
              bike.air = true;
              bike.vy = A.clamp((bike.prevGroundVy || 0) * 1.05, -660, 160) - 40;
              bike.takeoff = bike.angle;
              api.sfx('whoosh');
            } else {
              bike.y = gy;
              bike.prevGroundVy = dy / Math.max(dt, 0.001);
              const sl = Math.atan(slope(bike.x));
              bike.angle = A.lerp(bike.angle, sl, Math.min(1, dt * 14));
              if (Math.random() < (boosting ? 0.9 : 0.35)) {
                dust.push({ x: bike.x - 16, y: bike.y + 18, vx: A.rand(-90, -20), vy: A.rand(-50, -5), life: 0.5, max: 0.5, boost: boosting });
              }
            }
            if (!consumed && (keys.hit('Space') || keys.hit('ArrowUp') || keys.hit('KeyW'))) doJump();
          }

          if (bike.air) {
            bike.vy += (boosting ? 950 : 1400) * dt;
            bike.y += bike.vy * dt;
            let lean = 0;
            if (keys.down('ArrowLeft') || keys.down('KeyA')) lean -= 1;
            if (keys.down('ArrowRight') || keys.down('KeyD')) lean += 1;
            bike.angle += lean * (boosting ? 9.4 : 8.2) * dt;

            const landY = groundY(bike.x) - 20;
            if (bike.y >= landY) {
              const sl = Math.atan(slope(bike.x));
              if (Math.abs(angDiff(bike.angle, sl)) > 1.15) {
                crash();
              } else {
                bike.y = landY;
                bike.air = false;
                bike.vy = 0;
                const rot = bike.angle - bike.takeoff;
                const flips = Math.floor(Math.abs(rot) / (Math.PI * 2));
                if (flips > 0) {
                  const base = flips === 1 ? 500 : flips === 2 ? 1200 : flips * 800;
                  const pts = base * combo;
                  bike.bonus += pts;
                  boost = Math.min(100, boost + 28 * flips);
                  popup((flips > 1 ? flips + 'x ' : '') + (rot > 0 ? 'FRONTFLIP' : 'BACKFLIP') + '  +' + pts);
                  combo = Math.min(5, combo + 1);
                  comboT = 4;
                  api.sfx('coin');
                } else {
                  api.sfx('hop');
                }
                bike.angle = sl;
                shake = 0.3;
                hud();
              }
            }
          }

          if (bike.y > H + 140) crash();

          // boost orbs
          while (nextOrbX < bike.x + 900) {
            orbs.push({ x: nextOrbX, y: groundY(nextOrbX) - A.rand(75, 145), got: false, phase: Math.random() * 6 });
            nextOrbX += A.rand(420, 720);
          }
          for (const o of orbs) {
            if (!o.got && Math.hypot(o.x - bike.x, o.y - bike.y) < 30) {
              o.got = true;
              boost = Math.min(100, boost + 18);
              bike.bonus += 100;
              popup('+100 BOOST', '#22d3ee');
              api.sfx('coin');
              hud();
            }
          }
          orbs = orbs.filter(o => !o.got && o.x > bike.x - 320);

          comboT = Math.max(0, comboT - dt);
          if (comboT <= 0) combo = 1;

          camera = A.lerp(camera, bike.x - 200, Math.min(1, dt * 7));

          for (const d of dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 160 * dt; d.life -= dt; }
          dust = dust.filter(d => d.life > 0);

          for (const p of pops) { p.y -= 26 * dt; p.life -= dt; }
          pops = pops.filter(p => p.life > 0);

          hud();
        }

        /* ---------- draw ---------- */
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#1c1033');
        sky.addColorStop(0.55, '#52203f');
        sky.addColorStop(1, '#b34a3a');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        ctx.save();
        if (shake > 0) ctx.translate(A.rand(-3, 3) * shake, A.rand(-2, 2) * shake);

        // sun
        ctx.save();
        ctx.shadowColor = 'rgba(255,170,90,0.8)';
        ctx.shadowBlur = 50;
        ctx.fillStyle = '#ffd29a';
        ctx.beginPath(); ctx.arc(W * 0.72, 150, 38, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        // parallax hills
        for (const layer of [{ f: 0.25, base: 270, amp: 34, col: 'rgba(50,22,54,0.8)' }, { f: 0.5, base: 300, amp: 24, col: 'rgba(30,14,36,0.9)' }]) {
          ctx.fillStyle = layer.col;
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let sx = 0; sx <= W; sx += 10) {
            const wx = sx + camera * layer.f;
            ctx.lineTo(sx, layer.base + Math.sin(wx * 0.004) * layer.amp + Math.sin(wx * 0.011 + 2) * layer.amp * 0.4);
          }
          ctx.lineTo(W, H);
          ctx.closePath();
          ctx.fill();
        }

        // terrain
        const earth = ctx.createLinearGradient(0, 250, 0, H);
        earth.addColorStop(0, '#4a2a1a');
        earth.addColorStop(1, '#150c08');
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let sx = 0; sx <= W; sx += 5) ctx.lineTo(sx, groundY(sx + camera));
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = earth;
        ctx.fill();

        ctx.save();
        ctx.shadowColor = 'rgba(249,115,22,0.7)';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let sx = 0; sx <= W; sx += 5) {
          const y = groundY(sx + camera);
          if (sx === 0) ctx.moveTo(sx, y); else ctx.lineTo(sx, y);
        }
        ctx.stroke();
        ctx.restore();

        // orbs
        for (const o of orbs) {
          const ox = o.x - camera;
          if (ox < -30 || ox > W + 30) continue;
          const bob = Math.sin(time * 4 + o.phase) * 4;
          const oy = o.y + bob;
          ctx.save();
          ctx.shadowColor = 'rgba(34,211,238,0.9)';
          ctx.shadowBlur = 18;
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(ox, oy, 10, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(34,211,238,0.35)';
          ctx.beginPath(); ctx.arc(ox, oy, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#a5f3fc';
          ctx.beginPath(); ctx.arc(ox, oy, 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        // dust
        for (const d of dust) {
          ctx.globalAlpha = Math.max(0, d.life / d.max) * 0.6;
          ctx.fillStyle = d.boost ? '#67e8f9' : '#d6a06a';
          ctx.fillRect(d.x - camera, d.y, 3, 3);
        }
        ctx.globalAlpha = 1;

        // bike
        ctx.save();
        ctx.translate(bike.x - camera, bike.y);
        ctx.rotate(bike.angle);
        if (boosting) {
          const flame = 12 + Math.sin(time * 40) * 6;
          const fg = ctx.createLinearGradient(-14, 0, -26 - flame, 0);
          fg.addColorStop(0, '#fef08a');
          fg.addColorStop(0.5, '#22d3ee');
          fg.addColorStop(1, 'rgba(34,211,238,0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.moveTo(-12, -5);
          ctx.lineTo(-24 - flame, 0);
          ctx.lineTo(-12, 5);
          ctx.closePath();
          ctx.fill();
        }
        // wheels
        for (const wx of [-16, 16]) {
          ctx.fillStyle = '#0b0b12';
          ctx.beginPath(); ctx.arc(wx, 12, 9, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(wx, 12, 9, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.25)';
          ctx.lineWidth = 1;
          const spin = time * (bike.speed / 20);
          ctx.beginPath();
          ctx.moveTo(wx + Math.cos(spin) * 6, 12 + Math.sin(spin) * 6);
          ctx.lineTo(wx - Math.cos(spin) * 6, 12 - Math.sin(spin) * 6);
          ctx.stroke();
        }
        // frame
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-16, 12); ctx.lineTo(-2, -2); ctx.lineTo(16, 12);
        ctx.moveTo(-2, -2); ctx.lineTo(-6, -12);
        ctx.stroke();
        // rider
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(-12, 0); ctx.lineTo(-4, 8); ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.arc(-6, -16, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(-4, -16, 2, 0, Math.PI * 2); ctx.fill();
        ctx.lineCap = 'butt';
        ctx.restore();

        // pops
        for (const p of pops) {
          ctx.globalAlpha = Math.max(0, p.life / 1.5);
          ctx.fillStyle = p.color;
          ctx.font = '900 18px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.text, p.x - camera, p.y);
        }
        ctx.globalAlpha = 1;
        ctx.textAlign = 'left';

        // speed lines when boosting
        if (boosting) {
          ctx.strokeStyle = 'rgba(103,232,249,0.35)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) {
            const y = (i * 67 + time * 900) % H;
            ctx.beginPath();
            ctx.moveTo(W - 40 - (i % 3) * 30, y);
            ctx.lineTo(W - 130 - (i % 3) * 40, y);
            ctx.stroke();
          }
        }
        ctx.restore();

        // boost meter
        ctx.fillStyle = 'rgba(139,147,173,0.85)';
        ctx.font = '800 10px "Segoe UI", sans-serif';
        ctx.fillText('BOOST', 18, 26);
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        A.roundRect(ctx, 18, 32, 130, 10, 5); ctx.fill();
        const bgBoost = ctx.createLinearGradient(18, 0, 148, 0);
        bgBoost.addColorStop(0, '#22d3ee');
        bgBoost.addColorStop(1, '#fbbf24');
        ctx.fillStyle = bgBoost;
        A.roundRect(ctx, 18, 32, 130 * (boost / 100), 10, 5); ctx.fill();
        if (boosting) {
          ctx.fillStyle = 'rgba(103,232,249,0.9)';
          ctx.font = '800 9px "Segoe UI", sans-serif';
          ctx.fillText('BOOSTING', 156, 41);
        }

        // combo
        if (combo > 1) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 22px "Segoe UI", sans-serif';
          ctx.fillText('x' + combo, W - 22, 34);
          ctx.fillStyle = 'rgba(255,255,255,0.10)';
          A.roundRect(ctx, W - 122, 42, 100, 6, 3); ctx.fill();
          ctx.fillStyle = '#fbbf24';
          A.roundRect(ctx, W - 122, 42, 100 * (comboT / 4), 6, 3); ctx.fill();
          ctx.textAlign = 'left';
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(5,3,8,0.66)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fdba74';
          ctx.font = '900 42px "Segoe UI", sans-serif';
          ctx.fillText('DIRT BIKE', W / 2, H / 2 - 52);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Hit the ramps. Flip for points. Boost with style.', W / 2, H / 2 - 14);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 13px "Segoe UI", sans-serif';
          ctx.fillText('SPACE / ↑  jump   ·   ← →  lean in the air', W / 2, H / 2 + 22);
          ctx.fillStyle = '#fbbf24';
          ctx.fillText('SHIFT  boost   ·   land on your wheels', W / 2, H / 2 + 46);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to ride', W / 2, H / 2 + 80);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(5,3,8,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 40px "Segoe UI", sans-serif';
          ctx.fillText('WIPEOUT', W / 2, H / 2 - 34);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText(score() + ' pts · ' + Math.floor((bike.x - 120) / 10) + ' m', W / 2, H / 2 + 6);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 36);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to ride again', W / 2, H / 2 + 72);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     SKY DUEL (2P)
     ============================================================ */
  A.register({
    id: 'sky-duel',
    name: 'Sky Duel',
    emoji: '✈️',
    cat: '2P',
    blurb: 'Two planes, one sky, endless grudges. First to 3 kills.',
    glow: '#38bdf8',
    noBest: true,
    mount(root, api) {
      const W = 720, H = 460;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      let p1, p2, bullets, particles, clouds, state, winner, time, bonkT;

      function makePlane(x, y, angle, color) {
        return {
          x, y, angle,
          vx: Math.cos(angle) * 100, vy: Math.sin(angle) * 100,
          speed: 110, hp: 3, kills: 0, cool: 0, inv: 0,
          trail: [], color
        };
      }

      function hud() {
        api.hud('P1 <b class="hud-score">' + '♥'.repeat(Math.max(0, p1.hp)) + '</b> ' + p1.kills +
          ' · P2 <b>' + '♥'.repeat(Math.max(0, p2.hp)) + '</b> ' + p2.kills + ' · First to 3 kills');
      }

      function reset() {
        p1 = makePlane(180, H / 2, 0, '#22d3ee');
        p2 = makePlane(W - 180, H / 2, Math.PI, '#f472b6');
        bullets = [];
        particles = [];
        clouds = [];
        for (let i = 0; i < 10; i++) clouds.push({ x: Math.random() * W, y: Math.random() * H, r: A.rand(50, 140), a: A.rand(0.03, 0.08), sp: A.rand(4, 14) });
        state = 'ready';
        winner = null;
        time = 0;
        bonkT = 0;
        hud();
      }

      function burst(x, y, color, n) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = A.rand(30, 220);
          particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: A.rand(0.25, 0.8), max: 0.8, color, size: A.rand(2, 4) });
        }
      }

      function respawn(p) {
        const isP1 = p === p1;
        p.x = isP1 ? 180 : W - 180;
        p.y = H / 2;
        p.angle = isP1 ? 0 : Math.PI;
        p.vx = Math.cos(p.angle) * 100;
        p.vy = Math.sin(p.angle) * 100;
        p.speed = 110;
        p.hp = 3;
        p.inv = 2;
        p.trail = [];
      }

      function damage(target, shooter) {
        if (target.inv > 0) return;
        target.hp--;
        target.inv = 1.3;
        burst(target.x, target.y, target.color, 10);
        api.sfx('hit');
        if (target.hp <= 0) {
          shooter.kills++;
          api.sfx('boom');
          burst(target.x, target.y, target.color, 34);
          if (shooter.kills >= 3) {
            state = 'over';
            winner = shooter;
            api.sfx('win');
          } else {
            respawn(target);
          }
        }
        hud();
      }

      function stepPlane(p, up, down, left, right, fire, dt) {
        if (up) p.speed += 300 * dt;
        if (down) p.speed -= 320 * dt;
        p.speed -= (p.speed - 85) * 0.45 * dt;
        p.speed = A.clamp(p.speed, 55, 330);
        const turn = (right ? 1 : 0) - (left ? 1 : 0);
        p.angle += turn * 2.7 * dt;
        const k = 1 - Math.exp(-7 * dt);
        p.vx = A.lerp(p.vx, Math.cos(p.angle) * p.speed, k);
        p.vy = A.lerp(p.vy, Math.sin(p.angle) * p.speed, k);
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const m = 26;
        if (p.x < -m) p.x = W + m; else if (p.x > W + m) p.x = -m;
        if (p.y < -m) p.y = H + m; else if (p.y > H + m) p.y = -m;

        p.trail.unshift({ x: p.x, y: p.y });
        if (p.trail.length > 18) p.trail.pop();

        p.cool = Math.max(0, p.cool - dt);
        p.inv = Math.max(0, p.inv - dt);

        if (fire && p.cool <= 0) {
          p.cool = 0.27;
          const nx = Math.cos(p.angle), ny = Math.sin(p.angle);
          bullets.push({ x: p.x + nx * 22, y: p.y + ny * 22, vx: nx * 640 + p.vx * 0.35, vy: ny * 640 + p.vy * 0.35, owner: p, life: 1.3, color: p.color });
          api.sfx('pop');
        }
      }

      function planeCollision() {
        const dx = p2.x - p1.x, dy = p2.y - p1.y;
        const d = Math.hypot(dx, dy) || 0.001;
        if (d >= 36) return;
        const nx = dx / d, ny = dy / d;
        const ov = (36 - d) / 2;
        p1.x -= nx * ov; p1.y -= ny * ov;
        p2.x += nx * ov; p2.y += ny * ov;
        p1.vx -= nx * 90; p1.vy -= ny * 90;
        p2.vx += nx * 90; p2.vy += ny * 90;
        p1.angle += 0.25; p2.angle -= 0.25;
        if (bonkT <= 0) { api.sfx('bonk'); bonkT = 0.3; }
      }

      function drawPlane(p) {
        if (p.inv > 0 && Math.floor(time * 14) % 2 === 0) return;
        for (let i = p.trail.length - 1; i >= 0; i--) {
          const t = p.trail[i];
          ctx.globalAlpha = (1 - i / p.trail.length) * 0.22;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(t.x, t.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        // flame
        const flame = 8 + Math.sin(time * 30) * 4;
        const fg = ctx.createLinearGradient(-14, 0, -24 - flame, 0);
        fg.addColorStop(0, '#fbbf24');
        fg.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-12, -4);
        ctx.lineTo(-22 - flame, 0);
        ctx.lineTo(-12, 4);
        ctx.closePath();
        ctx.fill();

        ctx.shadowColor = p.color;
        ctx.shadowBlur = 16;
        const g = ctx.createLinearGradient(-14, 0, 20, 0);
        g.addColorStop(0, 'rgba(255,255,255,0.25)');
        g.addColorStop(0.6, p.color);
        g.addColorStop(1, '#f8fafc');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-8, -15);
        ctx.lineTo(-2, -4);
        ctx.lineTo(-14, -4);
        ctx.lineTo(-14, 4);
        ctx.lineTo(-2, 4);
        ctx.lineTo(-8, 15);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#071018';
        A.roundRect(ctx, 2, -4, 10, 8, 3);
        ctx.fill();
        ctx.fillStyle = '#a5f3fc';
        ctx.beginPath(); ctx.arc(8, 0, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      reset();

      api.loop(dt => {
        time += dt;
        bonkT = Math.max(0, bonkT - dt);

        if (state === 'ready' && (keys.hit('Space') || keys.hit('Enter'))) { state = 'play'; hud(); }
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        if (state === 'play') {
          stepPlane(p1, keys.down('KeyW'), keys.down('KeyS'), keys.down('KeyA'), keys.down('KeyD'), keys.down('Space'), dt);
          stepPlane(p2, keys.down('ArrowUp'), keys.down('ArrowDown'), keys.down('ArrowLeft'), keys.down('ArrowRight'), keys.down('Enter'), dt);
          planeCollision();

          for (const b of bullets) {
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.life -= dt;
            for (const target of [p1, p2]) {
              if (target === b.owner) continue;
              if (Math.hypot(b.x - target.x, b.y - target.y) < 17) {
                b.life = 0;
                damage(target, b.owner);
                break;
              }
            }
          }
          bullets = bullets.filter(b => b.life > 0 && b.x > -30 && b.x < W + 30 && b.y > -30 && b.y < H + 30);

          for (const p of particles) {
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.vx *= 0.97; p.vy *= 0.97;
            p.life -= dt;
          }
          particles = particles.filter(p => p.life > 0);

          for (const c of clouds) {
            c.x += c.sp * dt;
            if (c.x - c.r > W) c.x = -c.r;
          }
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a1430');
        bg.addColorStop(0.6, '#101a3a');
        bg.addColorStop(1, '#1a1233');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (const c of clouds) {
          const cg = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, c.r);
          cg.addColorStop(0, 'rgba(148,163,184,' + c.a + ')');
          cg.addColorStop(1, 'rgba(148,163,184,0)');
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
        }

        ctx.strokeStyle = 'rgba(56,189,248,0.08)';
        ctx.lineWidth = 1;
        for (let x = 40; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

        for (const b of bullets) {
          ctx.save();
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 12;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022);
          ctx.stroke();
          ctx.restore();
        }

        drawPlane(p1);
        drawPlane(p2);

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;

        ctx.font = '800 12px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(34,211,238,0.6)';
        ctx.fillText('P1 · WASD + SPACE', 18, H - 16);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(244,114,182,0.6)';
        ctx.fillText('P2 · ARROWS + ENTER', W - 18, H - 16);
        ctx.textAlign = 'left';

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(4,8,18,0.66)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#7dd3fc';
          ctx.font = '900 44px "Segoe UI", sans-serif';
          ctx.fillText('SKY DUEL', W / 2, H / 2 - 52);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Turn, burn, and shoot the other plane out of the sky.', W / 2, H / 2 - 14);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 13px "Segoe UI", sans-serif';
          ctx.fillText('P1  W thrust · S brake · A/D turn · Space fire', W / 2, H / 2 + 24);
          ctx.fillStyle = '#f472b6';
          ctx.fillText('P2  ↑ thrust · ↓ brake · ←/→ turn · Enter fire', W / 2, H / 2 + 48);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('First to 3 kills. Press Space to take off.', W / 2, H / 2 + 82);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,8,18,0.74)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = winner === p1 ? '#22d3ee' : '#f472b6';
          ctx.font = '900 46px "Segoe UI", sans-serif';
          ctx.fillText(winner === p1 ? 'P1 RULES THE SKY' : 'P2 RULES THE SKY', W / 2, H / 2 - 18);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '800 20px "Segoe UI", sans-serif';
          ctx.fillText(p1.kills + ' – ' + p2.kills, W / 2, H / 2 + 20);
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space for a rematch', W / 2, H / 2 + 56);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });
})();
