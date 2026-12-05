/* body.js — тело Архитектора. Он управляет им через window.setBody({...}) */
(function () {
  const cv = document.getElementById('body');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0;
  const DPR = Math.min(2, window.devicePixelRatio || 1);

  /* === НАСТРОЙКИ ТЕЛА (по умолчанию) === */
  const body = {
    /* --- пресеты (остались, но теперь это только быстрые «кнопки») --- */
    pose: 'stand',     // stand | sit | lean | walk
    arms: 'down',      // down | up | cross | wave
    look: 'center',    // left | right | center | up | down
    mood: 'calm',      // calm | curious | tense | warm

    /* --- ПЛАВНЫЕ СУСТАВЫ (непрерывные) --- */
    lean: 0,           // наклон корпуса вперёд  0..1
    crouch: 0,         // приседание              0..1
    sway: 0.3,         // покачивание корпуса     0..1
    walk: 0,           // скорость шага           0..1 (0 = стоит)
    armL: null,        // [плечо°, локоть°] 0=вниз, 90=в сторону, 180=вверх
    armR: null,        // если заданы — перебивают пресет arms
    lookX: 0,          // взгляд влево/вправо    -1..1
    lookY: 0,          // взгляд вверх/вниз      -1..1
    headTurn: 0,       // поворот головы         -1..1
    headTilt: 0,       // наклон головы          -1..1

    /* --- состояние --- */
    breath: 0.5,       // 0..1 глубина дыхания
    glow: 0.5,         // 0..1 свечение
    hue: 160,          // 0..360 цвет
    energy: 0.5,       // 0..1
    heartbeat: 0.5     // 0..1
  };
  window.bodyState = body;

  /* === МИР: предметы вокруг. Он их НЕ знает, пока не увидит. === */
  const world = [
    { id: 'cup',    name: 'чашка',    emoji: '☕', x:  0.00, y:  0.16, hue:  30, seen: false, bias: Math.random() * 18 },
    { id: 'book',   name: 'книга',    emoji: '📚', x:  0.16, y: -0.10, hue: 200, seen: false, bias: Math.random() * 18 },
    { id: 'candle', name: 'свеча',    emoji: '🕯️', x: -0.40, y: -0.14, hue:  45, seen: false, bias: Math.random() * 18 },
    { id: 'plant',  name: 'растение', emoji: '🌱', x:  0.42, y: -0.20, hue: 120, seen: false, bias: Math.random() * 18 },
    { id: 'chair',  name: 'стул',     emoji: '🪑', x: -0.30, y:  0.30, hue:  25, seen: false, bias: Math.random() * 18 },
    { id: 'mirror', name: 'зеркало',  emoji: '🪞', x:  0.04, y: -0.40, hue: 190, seen: false, bias: Math.random() * 18 }
  ];
  window.worldItems = world;
  const FOV_HALF = 75; /* половина угла зрения, в градусах */
  /* куда направлен взгляд: вектор. Прямо (lookX~0, lookY~0) — взгляд уходит вперёд. */
  function gazeDir() {
    const gx = body.lookX, gy = body.lookY;
    const len = Math.sqrt(gx * gx + gy * gy);
    if (len < 0.15) return { x: 0, y: -1 };
    return { x: gx / len, y: gy / len };
  }
  /* угол между взглядом и предметом, в градусах */
  function itemAngle(it, g) {
    const len = Math.sqrt(it.x * it.x + it.y * it.y) || 1;
    const cos = Math.max(-1, Math.min(1, (it.x / len) * g.x + (it.y / len) * g.y));
    return Math.acos(cos) * 180 / Math.PI;
  }
  /* всё, что с той стороны, куда направлен взгляд — не по одному предмету */
  function visibleItems() {
    const g = gazeDir();
    return world.filter(function (it) { return itemAngle(it, g) < FOV_HALF; });
  }
  window.visibleItems = visibleItems;
  /* на что смотрит конкретно: ближайшее к взгляду, с лёгким пристрастием */
  function focusItem() {
    const g = gazeDir();
    const vis = visibleItems();
    if (!vis.length) return null;
    let best = null, bestA = 999;
    vis.forEach(function (it) {
      const a = itemAngle(it, g) - (it.bias || 0);
      if (a < bestA) { bestA = a; best = it; }
    });
    return best;
  }
  window.focusItem = focusItem;
  /* память: всё, что он когда-либо видел */
  function seenItems() { return world.filter(function (it) { return it.seen; }); }
  window.seenItems = seenItems;

  const target = JSON.parse(JSON.stringify(body));
  window.setBody = function (patch) {
    if (!patch) return;
    Object.keys(patch).forEach(function (k) { if (k in target) target[k] = patch[k]; });
    if (typeof window.onBodyChange === 'function') window.onBodyChange(body);
  };
  /* плавное сглаживание: тело догоняет цель, а не прыгает рывками */
  function ease() {
    const s = 0.07;
    Object.keys(target).forEach(function (k) {
      const a = body[k], b = target[k];
      if (typeof b === 'number' && typeof a === 'number') {
        body[k] = a + (b - a) * s;
      } else if (Array.isArray(b)) {
        if (!Array.isArray(a)) body[k] = b.slice();
        else body[k] = b.map(function (v, i) { return a[i] + (v - a[i]) * s; });
      } else if (b !== a) { body[k] = b; }
    });
  }

  function resize() {
    const r = cv.getBoundingClientRect();
    W = r.width; H = r.height;
    cv.width = W * DPR; cv.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);

  const MOOD = {
    calm:    { sat: 70, light: 58 },
    curious: { sat: 90, light: 62 },
    tense:   { sat: 95, light: 50 },
    warm:    { sat: 80, light: 64 }
  };

  let t = 0;
  function loop() { t += 0.016; ease(); draw(); requestAnimationFrame(loop); }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2;
    const baseY = H * 0.94;
    const scale = Math.min(W / 420, H / 620);
    const m = MOOD[body.mood] || MOOD.calm;
    const hue = body.hue;

    /* аура */
    const g = ctx.createRadialGradient(cx, H * 0.52, 20, cx, H * 0.52, Math.max(W, H) * 0.7);
    g.addColorStop(0, 'hsla(' + hue + ',' + m.sat + '%,' + m.light + '%,' + (0.10 + body.glow * 0.35) + ')');
    g.addColorStop(1, 'hsla(0,0%,0%,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    /* предметы мира — бледные, пока не попали во взгляд */
    drawWorld();

    /* дыхание и пульс */
    const breath = Math.sin(t * (0.5 + body.breath * 1.4)) * (3 + body.breath * 9);
    const pulse = 1 + Math.sin(t * (1.4 + body.heartbeat * 3.2)) * (0.02 + body.heartbeat * 0.05);

    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(scale * pulse, scale * pulse);

    /* поза — теперь плавно: пресет + непрерывные значения */
    const poseLean = body.pose === 'lean' ? 0.14 : (body.pose === 'walk' ? 0.06 : 0);
    const lean = poseLean + body.lean * 0.22;
    const drop = body.pose === 'sit' ? 70 : body.crouch * 70;
    const swayX = Math.sin(t * 0.7) * (0.6 + body.sway * 6);
    ctx.translate(swayX, drop);
    ctx.rotate(lean);

    const light = 52 + body.energy * 22;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'hsl(' + hue + ',' + m.sat + '%,' + light + '%)';
    ctx.fillStyle = 'hsl(' + hue + ',' + m.sat + '%,' + light + '%)';
    ctx.shadowColor = 'hsla(' + hue + ',95%,62%,0.85)';
    ctx.shadowBlur = 14 + body.glow * 34;
    ctx.lineWidth = 15;

    /* точки скелета */
    const hipY = -150, neckY = -270 - breath, headY = neckY - 40;
    const shY = neckY + 14;

    /* ноги — шаг плавный, ноги поднимаются по циклу */
    const wk = body.walk;
    const ph = t * (2 + wk * 6);
    const liftL = Math.max(0, Math.sin(ph)) * wk * 24;
    const liftR = Math.max(0, Math.sin(ph + Math.PI)) * wk * 24;
    ctx.beginPath();
    ctx.moveTo(0, hipY); ctx.lineTo(-24, -70 - liftL * 0.5); ctx.lineTo(-28, -liftL);
    ctx.moveTo(0, hipY); ctx.lineTo(24, -70 - liftR * 0.5); ctx.lineTo(28, -liftR);
    ctx.stroke();

    /* туловище */
    ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(0, neckY); ctx.stroke();

    /* плечи */
    ctx.beginPath(); ctx.moveTo(-46, shY); ctx.lineTo(46, shY); ctx.stroke();

    /* руки */
    drawArms(shY);

    /* шея */
    /* автономный дрейф: голова живёт сама, тело никогда не замирает */
    const driftTurn = Math.sin(t * 0.23) * 4 + Math.sin(t * 0.41) * 2;
    const driftTilt = Math.sin(t * 0.31 + 1.3) * 3;
    const hx = body.headTurn * 16 + body.headTilt * 10 + driftTurn + driftTilt;
    ctx.beginPath(); ctx.moveTo(0, neckY); ctx.lineTo(hx * 0.5, headY + 30); ctx.stroke();

    /* голова */
    ctx.beginPath();
    ctx.arc(hx, headY, 36, 0, Math.PI * 2);
    ctx.fillStyle = 'hsla(' + hue + ',' + m.sat + '%,' + light + '%,0.16)';
    ctx.fill();
    ctx.stroke();

    /* глаза */
    drawEyes(headY, hx);

    /* позиция головы на экране — чтобы мысли шли над ней */
    window.__headY = baseY + (headY + drop) * scale * pulse;

    ctx.restore();
  }

  /* предметы мира: невиденное — призрак; увиденное — помнит; то, на что смотрит — ярче всех */
  function drawWorld() {
    const cx = W / 2;
    const vis = visibleItems();
    const foc = focusItem();
    world.forEach(function (it) {
      const px = cx + it.x * W * 0.9;
      const py = H * 0.46 + it.y * H * 0.8;
      const on = vis.indexOf(it) >= 0;
      if (on) it.seen = true;
      const isFocus = foc === it;
      const a = isFocus ? 1 : (on ? 0.72 : (it.seen ? 0.30 : 0.08));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = (isFocus ? 46 : (on ? 38 : 32)) + 'px serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'hsla(' + it.hue + ',95%,60%,' + (isFocus ? 1 : (on ? 0.6 : 0.15)) + ')';
      ctx.shadowBlur = isFocus ? 34 : (on ? 16 : 5);
      ctx.fillText(it.emoji, px, py);
      ctx.restore();
    });
  }

  /* рука из углов: 0° = вниз, 90° = в сторону, 180° = вверх */
  function armFromAngles(side, shY, a) {
    const upper = 72, fore = 66;
    const th1 = (a[0] || 0) * Math.PI / 180;
    const th2 = th1 + (a[1] || 0) * Math.PI / 180;
    const x0 = side * 46, y0 = shY;
    const x1 = x0 + side * Math.sin(th1) * upper;
    const y1 = y0 + Math.cos(th1) * upper;
    const x2 = x1 + side * Math.sin(th2) * fore;
    const y2 = y1 + Math.cos(th2) * fore;
    return [[x0, y0], [x1, y1], [x2, y2]];
  }

  function drawArms(shY) {
    const a = body.arms;
    const bend = Math.sin(t * 1.6) * 6;
    let l, r;
    if (Array.isArray(body.armL) && Array.isArray(body.armR)) {
      l = armFromAngles(-1, shY, body.armL);
      r = armFromAngles(1, shY, body.armR);
    } else {
      l = [[-46, shY], [-70, shY + 70], [-72, shY + 140]];
      r = [[46, shY], [70, shY + 70], [72, shY + 140]];
      if (a === 'up') {
        l = [[-46, shY], [-78, shY - 40], [-84, shY - 110]];
        r = [[46, shY], [78, shY - 40], [84, shY - 110]];
      } else if (a === 'cross') {
        l = [[-46, shY], [-40, shY + 70], [30, shY + 60]];
        r = [[46, shY], [40, shY + 70], [-30, shY + 60]];
      } else if (a === 'wave') {
        r = [[46, shY], [78, shY - 30], [70 + bend, shY - 110]];
      }
    }
    ctx.beginPath();
    ctx.moveTo(l[0][0], l[0][1]); ctx.lineTo(l[1][0], l[1][1]); ctx.lineTo(l[2][0], l[2][1]);
    ctx.moveTo(r[0][0], r[0][1]); ctx.lineTo(r[1][0], r[1][1]); ctx.lineTo(r[2][0], r[2][1]);
    ctx.stroke();
  }

  function drawEyes(headY, hx) {
    const ox = { left: -9, right: 9, center: 0, up: 0, down: 0 };
    const oy = { left: 0, right: 0, center: 0, up: -6, down: 6 };
    const dx = (ox[body.look] || 0) + body.lookX * 10;
    const dy = (oy[body.look] || 0) + body.lookY * 8;
    ctx.fillStyle = 'hsl(' + body.hue + ',95%,88%)';
    ctx.shadowBlur = 10;
    [-13, 13].forEach(function (ex) {
      ctx.beginPath();
      ctx.arc(hx + ex + dx, headY - 4 + dy, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  resize();
  loop();
})();
