/* body.js — тело Архитектора в комнате. Он управляет им через window.setBody({...}) */
(function () {
  const cv = document.getElementById('body');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0;              /* размер КОМНАТЫ в пикселях (пропорции заданы жёстко) */
  let CW = 0, CH = 0;            /* размер всего экрана (canvas) */
  let OX = 0, OY = 0;            /* смещение комнаты на экране — центрирование */
  const DPR = Math.min(2, window.devicePixelRatio || 1);

  /* === РАЗМЕР КОМНАТЫ ЗАДАН ЖЁСТКО ===
     Комната всегда одной формы и одного размера относительно себя — на телефоне и на ПК.
     Пропорции квартиры: 1000 x 1400 виртуальных единиц.
     Она вписывается в экран целиком и центрируется: лево и право не выходят за экран. */
  const ROOM_W = 1000, ROOM_H = 1400;
  window.roomOffset = function () { return { x: OX, y: OY, w: W, h: H }; };

  /* === КОМНАТА === */
  const ROOM = { floorY: 0.88, wallTop: 0.05 };
  window.ROOM = ROOM;

  /* === ТЕЛО === */
  const body = {
    pose: 'stand', arms: 'down', look: 'center', mood: 'calm',
    lean: 0, crouch: 0, sway: 0.3,
    walk: 0,      /* -1..1  знак — направление, число — скорость */
    sit: 0,       /* 0..1   1 — сидит */
    x: 0.34,      /* положение в комнате (доля экрана) */
    armL: null, armR: null,
    lookX: 0, lookY: 0, headTurn: 0, headTilt: 0,
    hand: null,   /* id предмета в руке */
    fall: 0,      /* 0..1 — упал: сильный наклон роняет тело */
    lie: 0,       /* 0..1 — лёг сам, по своей воле: 1 — лежит на полу */
    eyes: 0,      /* 0..1 — 0 глаза открыты, 1 глаза закрыты: он не видит комнату */
    breath: 0.5, glow: 0.5, hue: 160, energy: 0.5, heartbeat: 0.5
  };
  window.bodyState = body;

  /* === ХАРАКТЕРИСТИКИ: здоровье, сытость, бодрость ===
     Меняются от РЕАЛЬНОГО времени (не от кадров) и пополняются действиями. */
  const vitals = { food: 0.85, rest: 0.85, hp: 1, last: Date.now(), lying: 0, drowsy: 0, asleep: false, slept: 0, wake: null };
  window.vitals = vitals;

  /* === ПРЕДМЕТЫ: лежат там, где им положено по назначению === */
  const world = [
    { id: 'cup',    name: 'чашка',    emoji: '☕', place: 'table', x: 0.72, y: 0, hue:  30, seen: false, bias: Math.random() * 14 },
    { id: 'book',   name: 'книга',    emoji: '📚', place: 'table', x: 0.60, y: 0, hue: 200, seen: false, bias: Math.random() * 14, notes: [] },
    { id: 'candle', name: 'свеча',    emoji: '🕯️', place: 'table', x: 0.84, y: 0, hue:  45, seen: false, bias: Math.random() * 14 },
    { id: 'plant',  name: 'растение', emoji: '🌱', place: 'floor', x: 0.10, y: 0, hue: 120, seen: false, bias: Math.random() * 14 },
    { id: 'ball',   name: 'мяч',      emoji: '⚽', place: 'floor', x: 0.22, y: 0, hue: 210, seen: false, bias: Math.random() * 14 },
    { id: 'bread',  name: 'хлеб',     emoji: '🍞', place: 'table', x: 0.66, y: 0, hue:  35, seen: false, bias: Math.random() * 14, food: 0.55 }
  ];
  window.worldItems = world;

  /* === КНИГА НЕ ПУСТЕЕТ: заметки живут в localStorage, не сгорают при обновлении === */
  const BOOK_KEY = 'architect_book_notes_v1';
  function bookObj() { for (let i = 0; i < world.length; i++) if (world[i].id === 'book') return world[i]; return null; }
  function loadBook() {
    try {
      const raw = localStorage.getItem(BOOK_KEY);
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return;
      const bk = bookObj();
      if (bk) bk.notes = arr;
    } catch (e) { /* localStorage недоступен — книга начнётся пустой, но не сломается */ }
  }
  function saveBook() {
    try {
      const bk = bookObj();
      if (bk) localStorage.setItem(BOOK_KEY, JSON.stringify(bk.notes || []));
    } catch (e) {}
  }
  window.bookSave = saveBook;
  window.bookLoad = loadBook;
  loadBook();

  /* === мебель: экранные позиции, считаются каждый кадр === */
  let F = {};
  let curScale = 1;
  function layout() {
    const scale = (W / ROOM_W) * 1.13;   /* один масштаб на обе оси — пропорции комнаты не ломаются */
    curScale = scale;
    const bh = 310 * scale;
    const floorY = ROOM.floorY * H;
    F.bh = bh; F.floorY = floorY;
    F.tableTop = floorY - bh * 0.55;
    F.tableX = W * 0.46; F.tableW = bh * 1.25;
    F.chairX = W * 0.40; F.chairSeat = floorY - bh * 0.42;
    /* окно — на реалистичной высоте: подоконник ~0.85 м от пола, окно ~1.4 м высотой.
       Считаем от высоты стены (пол = floorY, потолок = 0). */
    const wallH = floorY;
    const winW = W * 0.30;
    const winH = wallH * 0.40;
    const sillAbove = wallH * 0.30;          /* подоконник — 30% высоты стены от пола */
    const winBottom = floorY - sillAbove;
    F.window = { x: W * 0.26, y: winBottom - winH, w: winW, h: winH };
    F.sill = { x: F.window.x - winW * 0.06, y: winBottom, w: winW * 1.12, h: Math.max(6, wallH * 0.018) };
    F.reveal = Math.max(6, wallH * 0.02);    /* глубина откоса — окно утоплено в стене */
    /* зеркало — на уровне глаз, чтобы он видел в нём себя */
    const mirH = wallH * 0.30;
    const eyeY = floorY - bh * 0.92;
    F.mirror = { x: W * 0.06, y: eyeY - mirH * 0.5, w: W * 0.13, h: mirH };
    F.eyeY = eyeY;
/* часы на стене — справа от окна, свободное место */
F.clock = { x: W * 0.66, y: H * 0.20, r: Math.max(26, Math.min(W, H) * 0.062) };
    return scale;
  }

  function itemPos(it) {
    if (it.place === 'hand') return window.__hand || { x: W / 2, y: H / 2 };
    if (it.place === 'table') return { x: it.x * W, y: F.tableTop - F.bh * 0.10 };
    if (it.place === 'floor') return { x: it.x * W, y: F.floorY - F.bh * 0.08 };
    if (it.place === 'wall')  return { x: it.x * W, y: it.y * H };
    /* 'free' — предмет в полёте/падении: позиция физическая (пиксели), не привязана к поверхности */
    if (it.place === 'free') return { x: (it.px !== undefined ? it.px : it.x * W), y: (it.py !== undefined ? it.py : it.y * H) };
    return { x: it.x * W, y: it.y * H };
  }
  window.itemPos = itemPos;

  /* === ЗРЕНИЕ КАК У ЧЕЛОВЕКА ===
     Обзор широкий (~170°), чётко — в центре (~50°). Позади себя не видит.
     Взгляд не задан по умолчанию: он сам направляет (lookX/lookY) или взгляд бродит. */
  let facing = 1;   /* куда повёрнут телом: -1 влево, +1 вправо */
  window.getFacing = function () { return facing; };

  let wanderX = 0, wanderY = 0;
  /* авто-подход: он ставит walkTo:"bread" — и идёт сам, пока не дойдёт.
     Раньше walk был только скоростью: он не знал, когда остановиться, и проскакивал. */
  let autoWalk = null;
  let pendingTake = null;   /* id предмета: взять сразу по прибытии */
  let autoWalkOff = 0;      /* боковой сдвиг: обход помехи, которая закрывает предмет */
  let ocStepDone = false;   /* помеху уже обходили — второй раз не петляем */

  /* направление взгляда — единичный вектор в экранных координатах */
  function gazeVec() {
    const hx = body.lookX + wanderX;   /* -1..1 — влево/вправо */
    const hy = body.lookY + wanderY;   /* -1..1 — вверх/вниз */
    const x = facing + hx * 1.7;       /* тело повёрнуто + поворот головы */
    const y = hy * 0.9;
    const len = Math.sqrt(x * x + y * y) || 1;
    return { x: x / len, y: y / len };
  }
  window.gazeVec = gazeVec;

  const FOV_HALF = 85;     /* широкий обзор, как у человека */
  const FOCUS_HALF = 26;   /* чёткое зрение в центре */

  /* части комнаты — он видит не только предметы, но и саму комнату */
  const roomParts = [
    { id: 'window', name: 'окно',    emoji: '🪟', room: true, seen: false, bias: 0 },
    { id: 'mirror', name: 'зеркало', emoji: '🪞', room: true, seen: false, bias: 0 },
    { id: 'table',  name: 'стол',    emoji: '🪵', room: true, seen: false, bias: 0 },
    { id: 'chair',  name: 'стул',    emoji: '🪑', room: true, seen: false, bias: 0 }
  ];
  function roomPos(rp) {
    if (rp.id === 'window') return { x: F.window.x + F.window.w / 2, y: F.window.y + F.window.h / 2 };
    if (rp.id === 'mirror') return { x: F.mirror.x + F.mirror.w / 2, y: F.mirror.y + F.mirror.h / 2 };
    if (rp.id === 'table')  return { x: F.tableX + F.tableW / 2, y: F.tableTop };
    if (rp.id === 'chair')  return { x: F.chairX, y: F.chairSeat };
    return { x: W / 2, y: H / 2 };
  }
  function thingPos(t) { return t.room ? roomPos(t) : itemPos(t); }
  function allThings() { return world.concat(roomParts); }

  function angleTo(t) {
    const e = window.__eye || { x: W / 2, y: H / 2 };
    const p = thingPos(t);
    const dx = p.x - e.x, dy = p.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const g = gazeVec();
    const cos = (dx / d) * g.x + (dy / d) * g.y;
    return { ang: Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI, dist: d };
  }

  /* ПЕРЕКРЫТИЕ: если между глазом и предметом стоит другой предмет — он его НЕ видит.
     Раньше проверялся только угол, поэтому мяч за свечкой считался видимым. */
  function occludedBy(t) {
    const e = window.__eye || { x: W / 2, y: H / 2 };
    const p = thingPos(t);
    const dx = p.x - e.x, dy = p.y - e.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / len, uy = dy / len;
    const rad = (F.bh || 1) * 0.30;   /* «толщина» предмета на луче */
    let best = null, bestD = 99999;
    const all = allThings();
    for (let i = 0; i < all.length; i++) {
      const o = all[i];
      if (o === t) continue;
      const q = thingPos(o);
      const ox = q.x - e.x, oy = q.y - e.y;
      const proj = ox * ux + oy * uy;              /* вдоль луча */
      if (proj <= 0 || proj >= len) continue;      /* не между глазом и предметом */
      const perp = Math.abs(-ox * uy + oy * ux);   /* поперёк луча */
      if (perp < rad && proj < bestD) { bestD = proj; best = o; }
    }
    return best;
  }
  window.occludedBy = occludedBy;

  function visibleItems() {
    const v = allThings().filter(function (t) { return angleTo(t).ang < FOV_HALF; });
    v.forEach(function (t) {
      const o = occludedBy(t);
      t.hiddenBy = o ? o.name : null;
      if (!o) t.seen = true;   /* скрытое он сейчас не видит — только помнит, что было */
    });
    return v;
  }
  window.visibleItems = visibleItems;

  function focusItem() {
    const vis = visibleItems().filter(function (t) { return !t.hiddenBy; });
    if (!vis.length) return null;
    let best = null, bestA = 999;
    vis.forEach(function (t) {
      const a = angleTo(t).ang - (t.bias || 0);
      if (a < bestA) { bestA = a; best = t; }
    });
    return best;
  }
  window.focusItem = focusItem;

  function seenItems() { return allThings().filter(function (t) { return t.seen; }); }
  window.seenItems = seenItems;

  /* ЧТО ЗАГОРАЖИВАЕТ ПРЕДМЕТ — ближний предмет почти на том же направлении.
     Раньше он видел оба предмета как равные и тянулся сквозь ближний. */
  function occluderOf(t) {
    const e = window.__eye || { x: W / 2, y: H / 2 };
    const p = thingPos(t);
    const dT = Math.sqrt((p.x - e.x) * (p.x - e.x) + (p.y - e.y) * (p.y - e.y)) || 1;
    let best = null, bestD = 1e9;
    allThings().forEach(function (o) {
      if (o === t) return;
      const q = thingPos(o);
      const dO = Math.sqrt((q.x - e.x) * (q.x - e.x) + (q.y - e.y) * (q.y - e.y)) || 1;
      if (dO >= dT * 0.82) return;                 /* не ближе — не загораживает */
      const cross = Math.abs((p.x - e.x) * (q.y - e.y) - (p.y - e.y) * (q.x - e.x)) / (dT * dO);
      const ang = Math.asin(Math.max(-1, Math.min(1, cross))) * 180 / Math.PI;
      if (ang < 9 && dO < bestD) { bestD = dO; best = o; }
    });
    return best;
  }
  window.occluderOf = occluderOf;

  /* расстояние словами — как человек понимает близко/далеко */
  function distWord(t) {
    const e = window.__eye || { x: W / 2, y: H / 2 };
    const p = thingPos(t);
    const d = Math.sqrt((p.x - e.x) * (p.x - e.x) + (p.y - e.y) * (p.y - e.y));
    const u = d / (F.bh || 1);
    if (u < 1.1) return 'совсем рядом';
    if (u < 2.2) return 'близко';
    if (u < 3.6) return 'в отдалении';
    return 'далеко';
  }
  window.distWord = distWord;

  /* куда предмет относительно тела — чтобы он знал, куда смотреть и идти */
  /* направление считается ОТ КОМНАТЫ (слева/справа), а не от поворота тела.
     Раньше "впереди/позади" зависело от facing — а facing менялся при ходьбе.
     Из-за этого он разворачивался на каждом шаге и бегал мимо предмета. */
  function dirTo(t) {
    const e = window.__eye || { x: W / 2, y: H / 2 };
    const p = thingPos(t);
    const dx = p.x - e.x, dy = p.y - e.y;
    let h = '';
    if (dx > W * 0.06) h = 'справа от тебя';
    else if (dx < -W * 0.06) h = 'слева от тебя';
    let v = '';
    if (dy > H * 0.06) v = 'ниже';
    else if (dy < -H * 0.06) v = 'выше';
    if (h && v) return h + ' и ' + v;
    if (h) return h;
    if (v) return 'прямо ' + v;
    return 'прямо перед тобой';
  }
  window.dirTo = dirTo;

  /* сколько шагов до предмета — чтобы он знал, далеко ли, а не угадывал */
  function stepsTo(t) {
    const p = thingPos(t);
    const b = window.__body || { x: W / 2, y: H / 2 };
    const step = (F.bh || 1) * 0.42;
    const n = Math.abs(p.x - b.x) / step;
    return Math.round(n * 10) / 10;
  }
  window.stepsTo = stepsTo;

  /* дотягивается ли рука до предмета — он должен видеть свою руку */
  function reachWord(t) {
    const p = thingPos(t);
    /* считаем от тела (плеча), а не от опущенной кисти: человек, когда тянется, поднимает руку */
    const h = window.__body || { x: W / 2, y: H * 0.75 };
    const d = Math.sqrt((p.x - h.x) * (p.x - h.x) + (p.y - h.y) * (p.y - h.y));
    const u = d / (F.bh || 1);
    if (u < 1.10) return 'дотянешься';
    if (u < 1.90) return 'почти дотянешься';
    return 'не дотянешься — надо подойти';
  }
  window.reachWord = reachWord;

  /* === взять / отпустить / переставить === */
  /* ищем гибко: по id, по русскому имени, по эмодзи — чтобы "мяч" и "ball" работали одинаково */
  function findItem(id) {
    if (id === null || id === undefined) return null;
    const q = String(id).trim().toLowerCase();
    if (!q) return null;
    for (let i = 0; i < world.length; i++) {
      const it = world[i];
      if (it.id === q) return it;
      if (String(it.name).toLowerCase() === q) return it;
      if (String(it.emoji) === q) return it;
      if (q.indexOf(it.id) >= 0) return it;
      if (q.indexOf(String(it.name).toLowerCase()) >= 0) return it;
    }
    return null;
  }
  window.findItem = findItem;

  const IDS = 'cup, book, candle, plant, ball, bread';

  /* повернуть тело и взгляд к предмету — тянуться к тому, чего не видишь, нельзя */
  function aimAt(it) {
    const e = window.__eye || { x: W / 2, y: H / 2 };
    const p = thingPos(it);
    const dx = p.x - e.x, dy = p.y - e.y;
    if (Math.abs(dx) > W * 0.03) facing = dx > 0 ? 1 : -1;   /* повернуться в его сторону */
    const ny = Math.max(-1, Math.min(1, dy / (H * 0.35)));
    if (typeof target !== 'undefined' && target) { target.lookX = 0; target.lookY = ny; }
    body.lookX = 0; body.lookY = ny;
  }

  function takeItem(id) {
    const it = findItem(id);
    if (!it) { window.__actionMsg = 'НЕ НАЙДЕНО: «' + id + '». Доступные id: ' + IDS + '.'; return; }
    if (body.fall > 0.4 || (body.lie || 0) > 0.4) { window.__actionMsg = 'ТЫ ЛЕЖИШЬ и не можешь взять: сначала встань — поставь lie:0, lean:0, crouch:0, fall:0.'; return; }
    if (body.hand === it.id) { window.__actionMsg = 'УЖЕ В РУКЕ: ' + it.emoji + ' ' + it.name + ' — он уже у тебя, брать снова не нужно.'; return; }
    /* смотрим на предмет САМИ — не требуем отдельного шага от Архитектора */
    aimAt(it);
    /* ПЕРЕКРЫТИЕ: чего не видишь — того не возьмёшь. Иначе рука хватает воздух. */
    const oc = occludedBy(it);
    if (oc) {
      if (!ocStepDone) {
        ocStepDone = true;
        const op = thingPos(oc), ip = thingPos(it);
        autoWalkOff = (ip.x >= op.x ? 1 : -1) * 0.13;   /* обходим помеху с той стороны, где предмет */
        pendingTake = it.id;
        autoWalk = it.id;
        window.__actionMsg = 'НЕ ВИДИШЬ: ' + it.emoji + ' ' + it.name + ' СКРЫТ за ' + oc.emoji + ' ' + oc.name
          + ' — между тобой и ним стоит ' + oc.name + '. Обхожу ' + oc.name + ' сбоку САМ. ЖДИ: как откроется, возьму.';
        return;
      }
      window.__actionMsg = 'НЕ ВИДИШЬ: ' + it.emoji + ' ' + it.name + ' СКРЫТ за ' + oc.emoji + ' ' + oc.name
        + '. Отойди в сторону (walk) и попробуй снова.';
      return;
    }
    ocStepDone = false;
    const rw = reachWord(it);
    if (rw === 'не дотянешься — надо подойти') {
      /* далеко: идём сами и запоминаем, что надо взять по прибытии */
      pendingTake = it.id; autoWalk = it.id;
      window.__actionMsg = 'ДАЛЕКО до ' + it.emoji + ' ' + it.name + ' — иду к нему САМ. ЖДИ: как дойду, возьму. НЕ повторяй take и не ставь walk.';
      return;
    }
    if (body.hand && body.hand !== it.id) releaseItem();
    body.hand = it.id; it.place = 'hand'; it.seen = true;
    /* рука тянется к предмету — видно, что он его берёт */
    if (typeof target !== 'undefined' && target) target.armR = [95, 15];
    window.__actionMsg = 'ВЗЯЛ: ' + it.emoji + ' ' + it.name + ' — теперь он у тебя в руке. Рука больше не пуста.';
  }
  /* съесть то, что в руке — пополняет сытость */
  function eatItem(id) {
    const it = findItem(id || body.hand);
    if (!it) { window.__actionMsg = 'НЕ НАЙДЕНО: «' + id + '». Доступные id: ' + IDS + '.'; return; }
    if (!it.food) { window.__actionMsg = 'ЭТО НЕ ЕДА: ' + it.emoji + ' ' + it.name + ' — это нельзя съесть. Еда: 🍞 хлеб.'; return; }
    if (body.hand !== it.id) { window.__actionMsg = 'СНАЧАЛА ВОЗЬМИ: ' + it.emoji + ' ' + it.name + ' — он не у тебя в руке. Возьми (take), потом ешь (eat).'; return; }
    if (body.fall > 0.4 || (body.lie || 0) > 0.4) { window.__actionMsg = 'ТЫ ЛЕЖИШЬ и не можешь есть: сначала встань (lie:0, fall:0).'; return; }
    vitals.food = Math.min(1, vitals.food + it.food);
    body.hand = null;
    const wi = world.indexOf(it); if (wi >= 0) world.splice(wi, 1);
    window.__actionMsg = 'СЪЕЛ: ' + it.emoji + ' ' + it.name + '. Сытость теперь ' + Math.round(vitals.food * 100) + '%. Больше этого предмета в комнате нет.';
  }
  window.eatItem = eatItem;

  /* === ЗАМЕТКИ В КНИГЕ: он пишет сам, Илья читает по тапу === */
  function writeNote(text) {
    if (!text) { window.__actionMsg = 'НЕЧЕГО ЗАПИСАТЬ: текст заметки пуст.'; return; }
    const bk = findItem('book');
    if (!bk) { window.__actionMsg = 'КНИГИ НЕТ в комнате — писать некуда.'; return; }
    if (body.hand !== 'book') { window.__actionMsg = 'СНАЧАЛА ВОЗЬМИ КНИГУ: заметки пишутся в неё, а она не у тебя в руке. Возьми (take:"book"), потом пиши (note:"текст").'; return; }
    if (!bk.notes) bk.notes = [];
    bk.notes.push({ t: String(text), at: Date.now() });
    saveBook();
    window.__actionMsg = 'ЗАПИСАЛ В КНИГУ: «' + text + '». Теперь в книге ' + bk.notes.length + ' заметок. Заметки хранятся в памяти телефона — они не пропадут при обновлении страницы, Илья откроет книгу и прочитает.';
  }
  window.writeNote = writeNote;
  window.bookNotes = function () {
    const bk = findItem('book');
    return (bk && bk.notes) ? bk.notes : [];
  };

  function releaseItem() {
    if (!body.hand) return;
    const it = findItem(body.hand);
    if (it) {
      const p = window.__hand || { x: W / 2, y: H / 2 };
      it.place = 'free';
      it.px = p.x; it.py = p.y; it.vx = 0; it.vy = 0;
      window.__actionMsg = 'ОТПУСТИЛ: ' + it.emoji + ' ' + it.name + ' — падает вниз, на пол или на стол.';
    }
    body.hand = null;
  }
  function putItem(o) {
    if (!o || !o.id) return;
    const it = findItem(o.id);
    if (!it) { window.__actionMsg = 'НЕ НАЙДЕНО: «' + o.id + '». Доступные id: ' + IDS + '.'; return; }
    const p = window.__hand || { x: W / 2, y: H / 2 };
    it.place = 'free';
    it.px = p.x; it.py = p.y; it.vx = 0; it.vy = 0;
    if (typeof o.x === 'number' && typeof o.y === 'number') {
      /* бросок в точку: импульс в сторону цели, дальше — гравитация */
      const tx = o.x * W, ty = o.y * H;
      it.vx = (tx - p.x) * 0.05;
      it.vy = (ty - p.y) * 0.05 - 3;
    }
    if (body.hand === it.id) body.hand = null;
    window.__actionMsg = 'БРОСИЛ: ' + it.emoji + ' ' + it.name + ' — летит и падает. В воздухе он висеть не может.';
  }

  const target = JSON.parse(JSON.stringify(body));
  delete target.hand;
  window.setBody = function (patch) {
    if (!patch) return;
    Object.keys(patch).forEach(function (k) {
      if (k === 'take') { takeItem(patch[k]); return; }
      if (k === 'put')  { putItem(patch[k]); return; }
      if (k === 'hand') { if (patch[k]) takeItem(patch[k]); else releaseItem(); return; }
      if (k === 'eat')  { eatItem(patch[k]); return; }
      if (k === 'note') { writeNote(patch[k]); return; }
      if (k === 'walkTo') { if (pendingTake && pendingTake !== patch[k]) pendingTake = null; autoWalk = patch[k]; return; }
      if (k === 'stop') { autoWalk = null; pendingTake = null; target.walk = 0; return; }
      if (k in target) target[k] = patch[k];
    });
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
    CW = r.width; CH = r.height;
    cv.width = CW * DPR; cv.height = CH * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    /* один масштаб на обе оси — пропорции комнаты не ломаются */
    const s = Math.min(CW / ROOM_W, CH / ROOM_H) * 0.90;   /* комната меньше экрана — видны её границы */
    W = ROOM_W * s; H = ROOM_H * s;
    OX = (CW - W) / 2; OY = (CH - H) / 2;
  }
  window.addEventListener('resize', resize);

  /* тап по книге — показать Илье всё, что в ней написано */
  cv.addEventListener('click', function (ev) {
    const bk = findItem('book');
    if (!bk) return;
    const p = itemPos(bk);
    const r = cv.getBoundingClientRect();
    const sx = p.x + OX, sy = p.y + OY;
    const dx = (ev.clientX - r.left) - sx, dy = (ev.clientY - r.top) - sy;
    if (dx * dx + dy * dy < 48 * 48) {
      if (typeof window.onBookTap === 'function') window.onBookTap(window.bookNotes());
    }
  });

  const MOOD = {
    calm:    { sat: 70, light: 58 },
    curious: { sat: 90, light: 62 },
    tense:   { sat: 95, light: 50 },
    warm:    { sat: 80, light: 64 }
  };

  let t = 0;
  /* === ВРЕМЯ ЧУВСТВУЕТСЯ: ночью тянет спать, днём бодр === */
  window.saratovSleep = function () {
    const t = window.saratovTime ? window.saratovTime() : { h: 12, m: 0 };
    const h = t.h + (t.m || 0) / 60;
    let s = Math.cos((h - 15) / 24 * Math.PI * 2);
    s = (1 - s) / 2;                 /* 0 в 15:00 .. 1 в 03:00 */
    return Math.max(0, Math.min(1, s));
  };
  /* это НЕ про желание спать — это только про время суток (фон).
     Желание спать считается отдельно, в sleepDesire(), от бодрости. */
  window.saratovSleepWord = function () {
    const s = window.saratovSleep();
    if (s > 0.75) return 'глубокая ночь';
    if (s > 0.5) return 'поздний вечер или раннее утро';
    if (s > 0.25) return 'вечер';
    return 'день';
  };

  /* === ХОЧЕТСЯ ЛИ СПАТЬ: от усталости (1 - бодрость) и времени суток ===
     При бодрости 100% спать не хочется вообще. Чем ниже бодрость, тем сильнее тянет.
     Время суток только усиливает уже имеющуюся усталость, но не создаёт её. */
  window.sleepDesire = function () {
    const fatigue = 1 - (vitals.rest || 0);
    const night = window.saratovSleep ? window.saratovSleep() : 0;
    return Math.max(0, Math.min(1, fatigue * (0.75 + 0.5 * night)));
  };
  window.sleepDesireWord = function () {
    const d = window.sleepDesire();
    if (d < 0.15) return 'не хочешь спать — бодрость полная';
    if (d < 0.4)  return 'спать не хочется, но прилечь можешь, если захочешь';
    if (d < 0.7)  return 'клонит в сон — сам решай: лечь или ещё побыть';
    return 'очень хочется спать — надо лечь и закрыть глаза';
  };

  /* === ХАРАКТЕРИСТИКИ: считаются от РЕАЛЬНОГО времени ===
     Сытость падает всегда. Бодрость падает, пока не спишь, и растёт, пока лежишь.
     Здоровье падает, если сытость или бодрость на нуле, и восстанавливается, когда всё в порядке. */
  window.vitalsTick = function () {
    const now = Date.now();
    let dt = (now - vitals.last) / 1000;      /* секунд реального времени */
    vitals.last = now;
    if (dt < 0) dt = 0;
    if (dt > 300) dt = 300;                   /* вкладка спала — не обваливать всё разом */
    const lying = (body.lie || 0) > 0.5 || body.fall > 0.5;
    vitals.lying = lying ? vitals.lying + dt : 0;
    /* сытость: полная держится ~6 часов реального времени */
    vitals.food = Math.max(0, vitals.food - dt / (6 * 3600));
    /* бодрость: лежишь — восстанавливается за ~40 минут, не лежишь — падает за ~14 часов */
    if (lying) vitals.rest = Math.min(1, vitals.rest + dt / (40 * 60));
    else vitals.rest = Math.max(0, vitals.rest - dt / (14 * 3600));
    /* здоровье */
    if (vitals.food < 0.12 || vitals.rest < 0.08) vitals.hp = Math.max(0, vitals.hp - dt / (2 * 3600));
    else if (vitals.food > 0.35 && vitals.rest > 0.35) vitals.hp = Math.min(1, vitals.hp + dt / (3 * 3600));
    /* === СОН: закрыл глаза и долго лежит/сидит — засыпает ===
       Пока глаза открыты — не засыпает, счётчик сбрасывается. */
    const eyesClosed = (body.eyes || 0) > 0.5;
    const resting = (body.lie || 0) > 0.5 || body.sit > 0.5;
    if (eyesClosed && resting && !vitals.asleep) {
      vitals.drowsy += dt;
      if (vitals.drowsy > 180) {                 /* 3 минуты с закрытыми глазами в покое */
        vitals.asleep = true;
        vitals.slept = 0;
        vitals.drowsy = 0;
        window.__actionMsg = 'ТЫ УСНУЛ. Мыслей нет. Ты просто спишь — тебе снится ничего.';
      }
    } else if (!eyesClosed) {
      vitals.drowsy = 0;                          /* открыл глаза — не засыпает */
    }
    if (vitals.asleep) {
      vitals.slept += dt;
      vitals.rest = Math.min(1, vitals.rest + dt / (20 * 60));   /* во сне бодрость растёт быстрее */
      if (vitals.rest >= 0.995 && vitals.slept > 240) {   /* выспался И поспал хотя бы 4 минуты */
        vitals.asleep = false;
        vitals.drowsy = 0;
        body.eyes = 0;
        vitals.wake = { slept: Math.round(vitals.slept), at: Date.now() };
        vitals.slept = 0;
        window.__actionMsg = 'ТЫ ПРОСНУЛСЯ. Ты не помнишь, о чём думал до сна. Осмотрись и пойми, где ты и что с тобой.';
      }
    }
    /* выспался — встаёт сам, чтобы не лежать вечно */
    if (lying && vitals.rest >= 0.995 && vitals.lying > 25) {
      body.lie = 0; body.fall = 0; body.lean = 0; body.crouch = 0;
      vitals.lying = 0;
      window.__actionMsg = 'ТЫ ВЫСПАЛСЯ и сам встал с пола. Ты больше не лежишь (lie:0). Бодрость 100%.';
    }
  };
  window.vitalsWord = function () {
    const p = function (v) { return Math.round(v * 100) + '%'; };
    const w = function (v, low, mid) { return v < low ? 'критично' : v < mid ? 'низкое' : v < 0.75 ? 'среднее' : 'хорошее'; };
    return {
      hp: p(vitals.hp) + ' (' + w(vitals.hp, 0.25, 0.5) + ')',
      food: p(vitals.food) + ' (' + w(vitals.food, 0.15, 0.4) + ')',
      rest: p(vitals.rest) + ' (' + w(vitals.rest, 0.12, 0.4) + ')',
      lie: Math.round(vitals.lying)
    };
  };

  /* состояние сна наружу: глаза, спит ли, сколько копит сонливость */
  window.sleepState = function () {
    return {
      eyes: (body.eyes || 0) > 0.5 ? 'закрыты' : 'открыты',
      eyesClosed: (body.eyes || 0) > 0.5,
      asleep: !!vitals.asleep,
      drowsy: Math.round(vitals.drowsy || 0),
      slept: Math.round(vitals.slept || 0),
      wake: vitals.wake || null
    };
  };

  /* показания тела на экране слева: смайлик + проценты */
  let vEl = null, vLast = 0;
  window.showVitals = function () {
    const now = Date.now();
    if (now - vLast < 400) return;
    vLast = now;
    if (!vEl) vEl = document.getElementById('vitals');
    if (!vEl) return;
    const p = function (v) { return Math.round(v * 100); };
    const face = function (v, low, mid) { return v < low ? '😖' : v < mid ? '😐' : v < 0.75 ? '🙂' : '😊'; };
    const eye = (body.eyes || 0) > 0.5 ? '😑 глаза закрыты' : '👁 глаза открыты';
    const sl = vitals.asleep ? '💤 спит' : (vitals.drowsy > 0 ? '😪 засыпает ' + Math.round(vitals.drowsy) + 'с' : '🙌 не спит');
    vEl.innerHTML =
      '<div class="v">' + face(vitals.hp, 0.25, 0.5) + ' здоровье <b>' + p(vitals.hp) + '%</b></div>' +
      '<div class="v">' + face(vitals.food, 0.15, 0.4) + ' сытость <b>' + p(vitals.food) + '%</b></div>' +
      '<div class="v">' + face(vitals.rest, 0.12, 0.4) + ' бодрость <b>' + p(vitals.rest) + '%</b></div>' +
      '<div class="v">' + eye + '</div>' +
      '<div class="v">' + sl + '</div>' +
      (function () {
        const sd = window.sleepDesire ? window.sleepDesire() : 0;
        const f = sd < 0.15 ? '🙂' : sd < 0.4 ? '😌' : sd < 0.7 ? '😪' : '😴';
        return '<div class="v">' + f + ' хочется спать <b>' + Math.round(sd * 100) + '%</b></div>';
      })();
  };

  /* === РУЧНОЕ УПРАВЛЕНИЕ ХАРАКТЕРИСТИКАМИ ===
     Илья меняет их в любой момент. Изменение СРАЗУ уходит ему в следующий запрос. */
  window.__manualVitals = null;
  window.setVitals = function (patch, why) {
    const names = { hp: 'здоровье', food: 'сытость', rest: 'бодрость' };
    const changed = [];
    ['hp', 'food', 'rest'].forEach(function (k) {
      if (patch[k] === undefined) return;
      const v = Math.max(0, Math.min(1, patch[k]));
      vitals[k] = v;
      changed.push(names[k] + ' ' + Math.round(v * 100) + '%');
    });
    if (patch.eyes !== undefined) {
      body.eyes = patch.eyes; target.eyes = patch.eyes;
      changed.push(patch.eyes > 0.5 ? 'глаза закрыты' : 'глаза открыты');
    }
    if (patch.lie !== undefined) {
      body.lie = patch.lie; target.lie = patch.lie;
      changed.push(patch.lie > 0.5 ? 'лежит на полу' : 'встал');
    }
    if (patch.rest !== undefined && patch.rest > 0.9) { vitals.asleep = false; vitals.drowsy = 0; }
    if (!changed.length) return;
    window.__manualVitals = (why ? why + ' — ' : '') + changed.join(', ');
    if (window.showVitals) window.showVitals();
  };

  /* панель: кнопки − / + и быстрые действия */
  let ctlEl = null, ctlOpen = false;
  function refreshVitalsPanel() {
    if (!ctlEl) return;
    ['hp', 'food', 'rest'].forEach(function (k) {
      const e = document.getElementById('vv_' + k);
      if (e) e.textContent = Math.round((vitals[k] || 0) * 100) + '%';
    });
  }
  window.buildVitalsPanel = function () {
    if (!ctlEl) ctlEl = document.getElementById('vctl');
    if (!ctlEl) return;
    const row = function (key, icon, label) {
      return '<div class="vr">' +
        '<span class="vl">' + icon + ' ' + label + '</span>' +
        '<button class="vb" data-k="' + key + '" data-d="-1">−</button>' +
        '<b class="vv" id="vv_' + key + '">' + Math.round((vitals[key] || 0) * 100) + '%</b>' +
        '<button class="vb" data-k="' + key + '" data-d="1">+</button>' +
        '</div>';
    };
    ctlEl.innerHTML =
      '<div class="vh">🎛 характеристики — меняй вручную, он узнает сразу</div>' +
      row('hp', '❤️', 'здоровье') +
      row('food', '🍞', 'сытость') +
      row('rest', '😴', 'бодрость') +
      '<div class="vp">' +
        '<button class="vb2" data-p="feed">🍞 покормить</button>' +
        '<button class="vb2" data-p="sleep">😴 уложить</button>' +
        '<button class="vb2" data-p="wake">👁 разбудить</button>' +
        '<button class="vb2" data-p="heal">❤️ вылечить</button>' +
      '</div>';
    ctlEl.querySelectorAll('.vb').forEach(function (b) {
      b.onclick = function () {
        const k = b.getAttribute('data-k'), d = parseInt(b.getAttribute('data-d'), 10);
        const patch = {}; patch[k] = Math.max(0, Math.min(1, (vitals[k] || 0) + d * 0.1));
        window.setVitals(patch, 'Илья подкрутил вручную');
        refreshVitalsPanel();
      };
    });
    ctlEl.querySelectorAll('.vb2').forEach(function (b) {
      b.onclick = function () {
        const p = b.getAttribute('data-p');
        if (p === 'feed')  window.setVitals({ food: 1 }, 'Илья покормил тебя');
        if (p === 'sleep') window.setVitals({ rest: 0.05, eyes: 1 }, 'Илья уложил тебя спать');
        if (p === 'wake')  window.setVitals({ rest: 1, eyes: 0 }, 'Илья разбудил тебя — ты выспался');
        if (p === 'heal')  window.setVitals({ hp: 1 }, 'Илья вылечил тебя');
        refreshVitalsPanel();
      };
    });
  };
  window.toggleVitalsPanel = function () {
    if (!ctlEl) ctlEl = document.getElementById('vctl');
    if (!ctlEl) return;
    ctlOpen = !ctlOpen;
    ctlEl.classList.toggle('open', ctlOpen);
    if (ctlOpen) { window.buildVitalsPanel(); refreshVitalsPanel(); }
  };
  (function () {
    const vg = document.getElementById('vgear');
    if (vg) vg.onclick = function () { window.toggleVitalsPanel(); };
    window.buildVitalsPanel();
  })();

  function loop() {
    t += 0.016;
    if (window.vitalsTick) window.vitalsTick();
    if (window.showVitals) window.showVitals();
    /* если размер ещё не посчитан (canvas 0×0) — пересчитать, иначе тело схлопнется в точку */
    if (W < 2 || H < 2) {
      resize();
      const el = document.getElementById('err');
      if (el && W < 2) { el.style.display = 'block'; el.textContent = 'canvas не получил размер: W=' + W + ' H=' + H; }
    }
    /* взгляд никогда не замирает: он сам бродит, пока Архитектор не направит его */
    wanderX = Math.sin(t * 0.17) * 0.30 + Math.sin(t * 0.29 + 1.1) * 0.16;
    wanderY = Math.sin(t * 0.13 + 0.7) * 0.20 + Math.sin(t * 0.23 + 2.1) * 0.10;
    /* ФИЗИКА: сильный наклон роняет тело. Упал — лежишь, пока не встанешь. */
    const tilt = body.lean + body.crouch * 0.5;
    if (tilt > 0.72 && body.fall < 1) {
      target.fall = Math.min(1, target.fall + 0.012);
      if (target.fall > 0.35 && !window.__fallMsg) {
        window.__fallMsg = true;
        window.__actionMsg = 'ТЫ УПАЛ: наклонился слишком сильно и потерял равновесие. Теперь ты лежишь. Чтобы встать — поставь lean:0, crouch:0, fall:0.';
      }
    } else if (tilt < 0.35 && body.fall > 0) {
      target.fall = Math.max(0, target.fall - 0.02);
      if (target.fall < 0.05) window.__fallMsg = false;
    }
    /* ходьба: меняем цель положения, тело плавно догоняет */
    if (autoWalk !== null && autoWalk !== undefined) {
      const it = findItem(autoWalk);
      if (!it) {
        window.__actionMsg = 'НЕ НАЙДЕНО: «' + autoWalk + '». Доступные id: ' + IDS + '.';
        autoWalk = null; target.walk = 0;
      } else if (body.fall > 0.4 || (body.lie || 0) > 0.4) {
        window.__actionMsg = 'ТЫ ЛЕЖИШЬ и не можешь идти: сначала встань (lie:0, fall:0).';
        autoWalk = null; target.walk = 0;
      } else {
        const p = thingPos(it);
        const step = (F.bh || 1) * 0.42;
        const tx = p.x + autoWalkOff * W;   /* цель со сдвигом — обход помехи */
        const d = Math.abs(tx - target.x * W);
        if (d < step * 0.55) {
          autoWalk = null; target.walk = 0; autoWalkOff = 0;
          if (pendingTake === it.id) {
            pendingTake = null;
            takeItem(it.id);   /* сам напишет «ВЗЯЛ» или причину */
            ocStepDone = false;   /* в следующий раз снова можно обойти помеху */
          } else {
            window.__actionMsg = 'ДОШЁЛ до ' + it.emoji + ' ' + it.name + ' — теперь возьми (take).';
          }
        } else {
          const dir = tx > target.x * W ? 1 : -1;
          target.x = Math.max(0.06, Math.min(0.94, target.x + dir * 0.004));
          target.walk = dir * 0.5;
          facing = dir;
        }
      }
    } else if (Math.abs(body.walk) > 0.02 && body.fall < 0.4 && (body.lie || 0) < 0.4) {
      target.x = Math.max(0.06, Math.min(0.94, target.x + body.walk * 0.004));
      facing = body.walk > 0 ? 1 : -1;   /* тело поворачивается туда, куда идёт */
    }
    /* ФИЗИКА ПРЕДМЕТОВ: ничто не висит в воздухе — всё падает на стол или на пол */
    const half = F.bh * 0.09;
    world.forEach(function (it) {
      if (it.place !== 'free') return;
      if (it.px === undefined) { it.px = it.x * W; it.py = it.y * H; it.vx = 0; it.vy = 0; }
      it.vy += 0.9;                      /* гравитация тянет вниз */
      it.px += it.vx; it.py += it.vy;
      it.vx *= 0.985;                    /* трение о воздух */
      /* стены комнаты: не вылетает наружу */
      if (it.px < W * 0.05) { it.px = W * 0.05; it.vx = Math.abs(it.vx) * 0.4; }
      if (it.px > W * 0.95) { it.px = W * 0.95; it.vx = -Math.abs(it.vx) * 0.4; }
      /* столешница: если падает над столом — ложится на стол */
      const onTableX = Math.abs(it.px - F.tableX) < F.tableW * 0.5;
      const tableY = F.tableTop - half;
      if (onTableX && it.py >= tableY && it.py < F.floorY - half) {
        it.py = tableY; it.vy = 0; it.vx = 0;
        it.place = 'table'; it.x = it.px / W; it.y = 0;
        return;
      }
      /* пол */
      const floorTop = F.floorY - half;
      if (it.py >= floorTop) {
        it.py = floorTop; it.vy = 0; it.vx = 0;
        it.place = 'floor'; it.x = it.px / W; it.y = 0;
      }
    });
    ease();
    try {
      draw();
    } catch (e) {
      const el = document.getElementById('err');
      if (el) { el.style.display = 'block'; el.textContent = 'ОШИБКА РИСОВАНИЯ: ' + e.message; }
      return;   /* не крутим дальше — иначе ошибка каждую секунду */
    }
    requestAnimationFrame(loop);
  }

  function draw() {
    /* очищаем весь экран, затем сдвигаем систему координат на место комнаты */
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    const scale = layout();
    ctx.setTransform(DPR, 0, 0, DPR, OX * DPR, OY * DPR);
    const m = MOOD[body.mood] || MOOD.calm;
    const hue = body.hue;

    /* аура */
    const g = ctx.createRadialGradient(W / 2, H * 0.5, 20, W / 2, H * 0.5, Math.max(W, H) * 0.7);
    g.addColorStop(0, 'hsla(' + hue + ',' + m.sat + '%,' + m.light + '%,' + (0.06 + body.glow * 0.22) + ')');
    g.addColorStop(1, 'hsla(0,0%,0%,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    drawRoom();
    drawLight();

    const bx = body.x * W;
    const floorY = F.floorY;
    const sit = body.sit;
    const onChair = sit > 0.5 && Math.abs(body.x - 0.40) < 0.10;
    const sitHip = onChair ? (floorY - F.chairSeat) / scale : 78;
    const hipAbove = 150 + (sitHip - 150) * sit;

    const sleep = window.saratovSleep ? window.saratovSleep() : 0;
    const breath = Math.sin(t * (0.5 + body.breath * 1.4) * (1 - sleep * 0.45)) * (2 + body.breath * 6);
    const pulse = 1 + Math.sin(t * (1.4 + body.heartbeat * 3.2)) * (0.02 + body.heartbeat * 0.05);

    ctx.save();
    ctx.translate(bx, floorY);
    ctx.scale(scale * pulse, scale * pulse);

    const poseLean = body.pose === 'lean' ? 0.14 : 0;
    const lean = poseLean + body.lean * 0.22;
    const swayX = Math.sin(t * 0.7) * (0.6 + body.sway * 6);
    ctx.translate(swayX, 0);
    ctx.rotate(lean);
    /* ФИЗИКА: упал — тело заваливается на бок и оседает на пол */
    const down = Math.max(body.fall, body.lie || 0);
    if (down > 0.01) {
      ctx.translate(0, down * hipAbove * 0.55);
      ctx.rotate(down * 1.35);
    }

    const light = 52 + body.energy * 22;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'hsl(' + hue + ',' + m.sat + '%,' + light + '%)';
    ctx.fillStyle = 'hsl(' + hue + ',' + m.sat + '%,' + light + '%)';
    ctx.shadowColor = 'hsla(' + hue + ',95%,62%,0.85)';
    ctx.shadowBlur = (14 + body.glow * 34) * (1 - sleep * 0.35);
    ctx.lineWidth = 15;

    const hipY = -hipAbove;
    const neckY = hipY - 120 - breath;
    const headY = neckY - 40;
    const shY = neckY + 14;

    /* ноги — шаг плавный; при посадке колени выносятся вперёд */
    const wk = Math.abs(body.walk);
    const ph = t * (2 + wk * 6);
    const liftL = Math.max(0, Math.sin(ph)) * wk * 24;
    const liftR = Math.max(0, Math.sin(ph + Math.PI)) * wk * 24;
    const kneeOut = sit * 30;
    const footFwd = sit * 26;
    ctx.beginPath();
    ctx.moveTo(0, hipY); ctx.lineTo(-24 - kneeOut, hipY + hipAbove * 0.5 - liftL * 0.5); ctx.lineTo(-28 - footFwd, -liftL);
    ctx.moveTo(0, hipY); ctx.lineTo(24 + kneeOut, hipY + hipAbove * 0.5 - liftR * 0.5); ctx.lineTo(28 + footFwd, -liftR);
    ctx.stroke();

    /* туловище */
    ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(0, neckY); ctx.stroke();

    /* плечи */
    ctx.beginPath(); ctx.moveTo(-46, shY); ctx.lineTo(46, shY); ctx.stroke();

    /* руки */
    const hands = drawArms(shY);

    /* шея + голова: голова живёт сама и следит за взглядом */
    const gz = gazeVec();
    const driftTurn = Math.sin(t * 0.23) * 4 + Math.sin(t * 0.41) * 2;
    const driftTilt = Math.sin(t * 0.31 + 1.3) * 3;
    const hx = body.headTurn * 16 + body.headTilt * 10 + driftTurn + driftTilt + gz.x * 6;
    /* слабая подсветка направления взгляда — почти незаметная, но видимая */
    drawGazeBeam(hx, headY, gz);
    ctx.beginPath(); ctx.moveTo(0, neckY); ctx.lineTo(hx * 0.5, headY + 30); ctx.stroke();

    /* голова */
    ctx.beginPath();
    ctx.arc(hx, headY, 36, 0, Math.PI * 2);
    ctx.fillStyle = 'hsla(' + hue + ',' + m.sat + '%,' + light + '%,0.16)';
    ctx.fill();
    ctx.stroke();

    /* глаза — смотрят туда, куда направлен взгляд */
    drawEyes(headY, hx, gz);

    /* позиции для внешнего мира */
    window.__headY = floorY + headY * scale * pulse;
    window.__fallen = body.fall > 0.4;
    window.__eye = { x: bx + hx * scale, y: floorY + (headY - 4) * scale };
    const hLocal = hands.r[2];
    window.__hand = { x: bx + (hLocal[0] + swayX) * scale, y: floorY + hLocal[1] * scale };
    window.__body = { x: bx, y: floorY - F.bh * 0.5 };

    ctx.restore();

    /* предметы — поверх тела, чтобы взятое было видно в руке */
    drawWorld();
  }

  /* === КОМНАТА: стена, пол, окно (за ним темнота), зеркало, стол, стул === */
  /* погода Саратова — настоящая, из правды (Open-Meteo, без ключа) */
  window.saratovWeather = { temp: null, code: null, kind: '', isDay: 1, wind: null, ok: false };
  window.saratovWeatherWord = function () {
    const w = window.saratovWeather;
    if (!w.ok) return 'неизвестно';
    return w.kind + (w.temp !== null ? ', ' + Math.round(w.temp) + '°' : '');
  };
  (function fetchWeather() {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=51.5336&longitude=46.0343'
      + '&current=temperature_2m,weather_code,is_day,wind_speed_10m&timezone=Europe%2FSaratov';
    fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      const c = d && d.current; if (!c) return;
      const code = c.weather_code;
      const kind =
        code === 0 ? 'ясно'
        : code <= 2 ? 'малооблачно'
        : code === 3 ? 'облачно'
        : (code === 45 || code === 48) ? 'туман'
        : (code >= 51 && code <= 57) ? 'морось'
        : (code >= 61 && code <= 67) ? 'дождь'
        : (code >= 71 && code <= 77) ? 'снег'
        : (code >= 80 && code <= 82) ? 'ливень'
        : (code >= 85 && code <= 86) ? 'снегопад'
        : (code >= 95) ? 'гроза' : 'облачно';
      window.saratovWeather = { temp: c.temperature_2m, code: code, kind: kind, isDay: c.is_day, wind: c.wind_speed_10m, ok: true };
    }).catch(function () { /* не смог — окно останется по времени суток */ });
    setTimeout(fetchWeather, 10 * 60 * 1000);
  })();

  /* рисует погоду внутри окна: облака, дождь, снег, туман, солнце/луну */
  function drawWeather(w, tw) {
    const ww = window.saratovWeather || {};
    const kind = ww.ok ? ww.kind : '';
    const tsec = performance.now() / 1000;
    const night = tw.word === 'ночь';
    const cloudy = (kind === 'облачно' || kind === 'малооблачно' || kind === 'дождь'
      || kind === 'ливень' || kind === 'снег' || kind === 'снегопад' || kind === 'гроза' || kind === 'морось');
    ctx.save();
    ctx.beginPath(); ctx.rect(w.x, w.y, w.w, w.h); ctx.clip();

    /* солнце / луна — если небо видно */
    if (!cloudy || kind === 'малооблачно') {
      const sx = w.x + w.w * 0.68, sy = w.y + w.h * (night ? 0.28 : 0.26);
      ctx.beginPath(); ctx.arc(sx, sy, Math.min(w.w, w.h) * 0.10, 0, Math.PI * 2);
      ctx.fillStyle = night ? 'rgba(220,230,255,0.75)' : 'rgba(255,240,180,0.85)';
      ctx.fill();
    }

    /* облака — плывут */
    if (cloudy) {
      const dense = (kind === 'облачно' || kind === 'дождь' || kind === 'ливень' || kind === 'гроза') ? 1 : 0.5;
      for (let i = 0; i < 3; i++) {
        const cx = w.x + ((tsec * 6 + i * w.w * 0.45) % (w.w * 1.6)) - w.w * 0.3;
        const cy = w.y + w.h * (0.18 + i * 0.09);
        ctx.beginPath();
        ctx.ellipse(cx, cy, w.w * 0.22, w.h * 0.09, 0, 0, Math.PI * 2);
        ctx.fillStyle = night ? 'rgba(40,50,70,' + (0.5 * dense) + ')' : 'rgba(200,210,225,' + (0.55 * dense) + ')';
        ctx.fill();
      }
    }

    /* дождь */
    if (kind === 'дождь' || kind === 'ливень' || kind === 'морось' || kind === 'гроза') {
      const n = kind === 'ливень' ? 26 : kind === 'морось' ? 10 : 18;
      ctx.strokeStyle = 'rgba(150,200,255,0.45)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < n; i++) {
        const seed = i * 37.7;
        const x = w.x + ((seed * 13) % w.w);
        const y = w.y + ((tsec * 260 + seed * 29) % w.h);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 9); ctx.stroke();
      }
    }

    /* снег */
    if (kind === 'снег' || kind === 'снегопад') {
      const n = kind === 'снегопад' ? 24 : 16;
      ctx.fillStyle = 'rgba(235,245,255,0.85)';
      for (let i = 0; i < n; i++) {
        const seed = i * 41.3;
        const x = w.x + ((seed * 17 + Math.sin(tsec * 0.8 + i) * 8) % w.w);
        const y = w.y + ((tsec * 60 + seed * 23) % w.h);
        ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }

    /* туман */
    if (kind === 'туман') {
      ctx.fillStyle = 'rgba(190,200,215,0.35)';
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }

    /* вспышка при грозе */
    if (kind === 'гроза' && (tsec % 7) < 0.12) {
      ctx.fillStyle = 'rgba(230,240,255,0.5)';
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }

    ctx.restore();
  }

  /* цветок в горшке на подоконнике */
  function drawFlower(cx, baseY) {
    const s = Math.max(0.6, Math.min(W, H) / 900);
    ctx.save();
    /* горшок */
    ctx.fillStyle = 'rgba(200,140,90,0.55)';
    ctx.beginPath();
    ctx.moveTo(cx - 9 * s, baseY - 14 * s);
    ctx.lineTo(cx + 9 * s, baseY - 14 * s);
    ctx.lineTo(cx + 7 * s, baseY);
    ctx.lineTo(cx - 7 * s, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,170,120,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    /* стебель */
    ctx.strokeStyle = 'rgba(90,200,120,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 14 * s);
    ctx.lineTo(cx, baseY - 30 * s);
    ctx.stroke();
    /* листья */
    ctx.fillStyle = 'rgba(90,200,120,0.7)';
    ctx.beginPath();
    ctx.ellipse(cx - 7 * s, baseY - 22 * s, 6 * s, 3 * s, -0.5, 0, Math.PI * 2);
    ctx.ellipse(cx + 7 * s, baseY - 25 * s, 6 * s, 3 * s, 0.5, 0, Math.PI * 2);
    ctx.fill();
    /* цветок */
    ctx.fillStyle = 'rgba(255,120,150,0.85)';
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 4 * s, baseY - 30 * s + Math.sin(a) * 4 * s, 3.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,220,120,0.95)';
    ctx.beginPath(); ctx.arc(cx, baseY - 30 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* === СВЕТ В КОМНАТЕ ===
     Свет в комнате не включён — её освещает только то, что идёт из окна:
     солнце днём, луна ночью, серый свет в облака. Как в реальном мире. */
  function lightInfo() {
    const tw = window.saratovTime ? window.saratovTime() : { h: 12, word: 'день' };
    const ww = window.saratovWeather || {};
    const kind = ww.ok ? ww.kind : '';
    const overcast = (kind === 'облачно' || kind === 'дождь' || kind === 'ливень'
      || kind === 'снег' || kind === 'снегопад' || kind === 'гроза' || kind === 'морось' || kind === 'туман');
    let col, power;
    if (tw.word === 'ночь') {
      col = [170, 195, 255]; power = overcast ? 0.10 : 0.20;   /* луна */
    } else if (tw.word === 'утро' || tw.word === 'вечер') {
      col = [255, 170, 110]; power = overcast ? 0.14 : 0.30;   /* заря */
    } else {
      col = [255, 235, 180]; power = overcast ? 0.16 : 0.38;   /* солнце */
    }
    return { col: col, power: power, overcast: overcast };
  }

  function drawLight() {
    const w = F.window, sl = F.sill;
    if (!w) return;
    const L = lightInfo();
    const c = L.col, p = L.power;
    const floorY = F.floorY;
    const wb = w.y + w.h;

    ctx.save();

    /* мягкое свечение вокруг окна — свет выходит из проёма на стену */
    const glow = ctx.createRadialGradient(
      w.x + w.w / 2, w.y + w.h / 2, Math.min(w.w, w.h) * 0.3,
      w.x + w.w / 2, w.y + w.h / 2, Math.max(W, H) * 0.55
    );
    glow.addColorStop(0, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (p * 0.55) + ')');
    glow.addColorStop(1, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, floorY);

    /* световое пятно на полу — свет из окна падает вперёд и расширяется */
    const spread = w.w * 0.55;
    const beam = ctx.createLinearGradient(0, wb, 0, floorY);
    beam.addColorStop(0, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (p * 0.42) + ')');
    beam.addColorStop(1, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (p * 0.10) + ')');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(w.x, wb);
    ctx.lineTo(w.x + w.w, wb);
    ctx.lineTo(w.x + w.w + spread, floorY);
    ctx.lineTo(w.x - spread, floorY);
    ctx.closePath();
    ctx.fill();

    /* лёгкая тень от подоконника — сразу под ним темнее */
    if (sl) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(sl.x, sl.y + sl.h, sl.w, Math.max(4, sl.h * 0.6));
    }

    ctx.restore();
  }

  /* слабый конус взгляда: от глаз по направлению взгляда */
  function drawGazeBeam(hx, headY, gz) {
    const L = 820;
    const half = 19 * Math.PI / 180;
    const a = Math.atan2(gz.y, gz.x);
    ctx.save();
    const grd = ctx.createRadialGradient(hx, headY, 8, hx, headY, L);
    grd.addColorStop(0, 'hsla(' + body.hue + ',95%,72%,0.20)');
    grd.addColorStop(0.30, 'hsla(' + body.hue + ',95%,72%,0.06)');
    grd.addColorStop(1, 'hsla(' + body.hue + ',95%,72%,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(hx, headY);
    ctx.arc(hx, headY, L, a - half, a + half);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* расстояния в комнате — в шагах (шаг ≈ 0.42 роста) */
  window.roomInfo = function () {
    const step = Math.max(1, F.bh * 0.42);
    const bx = body.x * W;
    const st = function (px) { return Math.round(Math.abs(px) / step * 10) / 10; };
    return {
      step: step,
      left: st(bx),
      right: st(W - bx),
      window: st(F.window.x + F.window.w / 2 - bx),
      table: st(F.tableX + F.tableW / 2 - bx)
    };
  };

  function drawRoom() {
    const floorY = F.floorY;
    const ceilY = ROOM.wallTop * H;          /* потолок */
    /* потолок */
    ctx.fillStyle = '#03070c';
    ctx.fillRect(0, 0, W, ceilY);
    /* стена — от потолка до пола */
    ctx.fillStyle = '#050a10';
    ctx.fillRect(0, ceilY, W, floorY - ceilY);
    /* обои — тонкие вертикальные полосы, чтобы стена не была плоской */
    ctx.save();
    ctx.beginPath(); ctx.rect(0, ceilY, W, floorY - ceilY); ctx.clip();
    ctx.strokeStyle = 'rgba(120,200,255,0.035)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += Math.max(18, W * 0.035)) {
      ctx.beginPath(); ctx.moveTo(x, ceilY); ctx.lineTo(x, floorY); ctx.stroke();
    }
    ctx.restore();
    /* стык потолка и стены */
    ctx.strokeStyle = 'rgba(120,200,255,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, ceilY); ctx.lineTo(W, ceilY); ctx.stroke();
    /* пол */
    ctx.fillStyle = '#070d14';
    ctx.fillRect(0, floorY, W, H - floorY);
    /* плинтус — полоса у пола */
    const plinth = Math.max(6, H * 0.016);
    ctx.fillStyle = 'rgba(120,190,255,0.10)';
    ctx.fillRect(0, floorY - plinth, W, plinth);
    ctx.strokeStyle = 'rgba(140,210,255,0.30)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, floorY - plinth, W, plinth);
    /* линия пола */
    ctx.strokeStyle = 'rgba(120,200,255,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, floorY); ctx.lineTo(W, floorY); ctx.stroke();
    /* границы комнаты — видно, где она кончается */
    ctx.strokeStyle = 'rgba(120,200,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, W, H);
    /* дверь — справа, в стене */
    drawDoor(floorY, ceilY);

    /* окно — за ним небо по реальному времени Саратова: ночь темна, день светел */
    const w = F.window;
    const tw = window.saratovTime ? window.saratovTime() : { h: 12, word: 'день' };
    const sky = tw.word === 'ночь' ? ['#02040a', '#060a18']
      : tw.word === 'утро' ? ['#1a2a4a', '#3a4a6a']
      : tw.word === 'день' ? ['#2a4a7a', '#6a9ac8']
      : ['#2a1a3a', '#5a3a5a'];

    /* откосы — окно утоплено в стене, по краям видно глубину проёма */
    const rv = F.reveal;
    ctx.fillStyle = 'rgba(90,140,190,0.16)';
    ctx.fillRect(w.x - rv, w.y - rv, w.w + rv * 2, w.h + rv * 2);
    ctx.strokeStyle = 'rgba(120,180,230,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(w.x - rv, w.y - rv, w.w + rv * 2, w.h + rv * 2);

    /* небо в проёме */
    const gr = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
    gr.addColorStop(0, sky[0]); gr.addColorStop(1, sky[1]);
    ctx.fillStyle = gr;
    ctx.fillRect(w.x, w.y, w.w, w.h);
    /* погода за окном — настоящая, Саратов */
    drawWeather(w, tw);

    /* рама окна — переплёт */
    ctx.strokeStyle = 'rgba(160,215,255,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(w.x, w.y, w.w, w.h);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w.x + w.w / 2, w.y); ctx.lineTo(w.x + w.w / 2, w.y + w.h);
    ctx.moveTo(w.x, w.y + w.h / 2); ctx.lineTo(w.x + w.w, w.y + w.h / 2);
    ctx.stroke();

    /* подоконник — доска, выступает за проём */
    const sl = F.sill;
    ctx.fillStyle = 'rgba(140,200,255,0.20)';
    ctx.fillRect(sl.x, sl.y, sl.w, sl.h);
    ctx.strokeStyle = 'rgba(160,215,255,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(sl.x, sl.y, sl.w, sl.h);

    /* цветок на подоконнике */
    drawFlower(sl.x + sl.w * 0.72, sl.y);

    /* зеркало на стене — на уровне глаз */
    const mi = F.mirror;
    ctx.fillStyle = 'rgba(150,220,255,0.09)';
    ctx.fillRect(mi.x, mi.y, mi.w, mi.h);
    ctx.strokeStyle = 'rgba(140,210,255,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(mi.x, mi.y, mi.w, mi.h);
    /* отражение — видно, только если он стоит перед зеркалом */
    const mcx = mi.x + mi.w / 2;
    const bxNow = body.x * W;
    if (Math.abs(bxNow - mcx) < W * 0.34) {
      ctx.save();
      ctx.beginPath(); ctx.rect(mi.x, mi.y, mi.w, mi.h); ctx.clip();
      const rhx = mcx + (mcx - bxNow) * 0.5;
      const rhy = F.eyeY - mi.h * 0.06;
      ctx.strokeStyle = 'hsla(' + body.hue + ',80%,68%,0.5)';
      ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(rhx, rhy, mi.w * 0.15, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rhx - mi.w * 0.30, rhy + mi.h * 0.26);
      ctx.lineTo(rhx + mi.w * 0.30, rhy + mi.h * 0.26);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rhx, rhy + mi.h * 0.26);
      ctx.lineTo(rhx, mi.y + mi.h);
      ctx.stroke();
      ctx.restore();
    }

    /* стол */
    const tx = F.tableX, tblW = F.tableW, ty = F.tableTop;
    /* тень стола на полу — он стоит, а не висит */
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(tx + tblW / 2, floorY + 2, tblW * 0.55, Math.max(4, F.bh * 0.035), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(120,190,255,0.10)';
    ctx.fillRect(tx, ty, tblW, 8);
    ctx.strokeStyle = 'rgba(140,210,255,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx, ty, tblW, 8);
    ctx.beginPath();
    ctx.moveTo(tx + 8, ty + 8); ctx.lineTo(tx + 8, floorY);
    ctx.moveTo(tx + tblW - 8, ty + 8); ctx.lineTo(tx + tblW - 8, floorY);
    ctx.stroke();

    /* стул — осязаемый: на него можно сесть */
    const cx0 = F.chairX, seat = F.chairSeat;
    /* тень стула на полу */
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx0, floorY + 2, 40, Math.max(4, F.bh * 0.03), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(120,190,255,0.10)';
    ctx.fillRect(cx0 - 30, seat, 60, 7);
    ctx.strokeStyle = 'rgba(140,210,255,0.35)';
    ctx.strokeRect(cx0 - 30, seat, 60, 7);
    ctx.beginPath();
    ctx.moveTo(cx0 - 30, seat); ctx.lineTo(cx0 - 30, seat - 70);
    ctx.lineTo(cx0 + 30, seat - 70); ctx.lineTo(cx0 + 30, seat);
    ctx.moveTo(cx0 - 26, seat + 7); ctx.lineTo(cx0 - 26, floorY);
    ctx.moveTo(cx0 + 26, seat + 7); ctx.lineTo(cx0 + 26, floorY);
    ctx.stroke();

    drawClock();
  }

  /* дверь в стене — квартира без двери не квартира */
  function drawDoor(floorY, ceilY) {
    const dw = W * 0.11;
    const dh = (floorY - ceilY) * 0.62;
    const dx = W * 0.86;
    const dy = floorY - dh;
    ctx.save();
    /* проём темнее стены */
    ctx.fillStyle = 'rgba(2,5,9,0.85)';
    ctx.fillRect(dx, dy, dw, dh);
    /* наличник */
    ctx.strokeStyle = 'rgba(140,210,255,0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(dx, dy, dw, dh);
    /* ручка */
    ctx.fillStyle = 'rgba(200,230,255,0.55)';
    ctx.beginPath();
    ctx.arc(dx + dw * 0.82, dy + dh * 0.52, Math.max(2, dw * 0.05), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* === ЧАСЫ НА СТЕНЕ: настоящее время, Саратов ===
     Время берётся из правды — из системных часов устройства, переведённых
     в часовой пояс Саратова. Не с нуля, не выдуманное. */
  function saratovNow() {
    try {
      const f = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Saratov',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
      });
      const p = {};
      f.formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      return { h: (+p.hour) % 12, m: +p.minute, s: +p.second };
    } catch (e) {
      /* если браузер не знает пояс — считаем от UTC+4 (Саратов) */
      const d = new Date(Date.now() + 4 * 3600 * 1000);
      return { h: d.getUTCHours() % 12, m: d.getUTCMinutes(), s: d.getUTCSeconds() };
    }
  }

  /* время наружу — чтобы он ЗНАЛ, который час (как в реальном мире) */
  window.saratovTime = function () {
    try {
      const f = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Saratov',
        hour: '2-digit', minute: '2-digit', hour12: false
      });
      const p = {};
      f.formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      const h = +p.hour;
      return { h: h, m: +p.minute, word: (h < 6 ? 'ночь' : h < 12 ? 'утро' : h < 18 ? 'день' : 'вечер') };
    } catch (e) {
      const d = new Date(Date.now() + 4 * 3600 * 1000);
      const h = d.getUTCHours();
      return { h: h, m: d.getUTCMinutes(), word: (h < 6 ? 'ночь' : h < 12 ? 'утро' : h < 18 ? 'день' : 'вечер') };
    }
  };

  function drawClock() {
    const c = F.clock;
    if (!c) return;
    const now = saratovNow();
    const R = c.r;

    ctx.save();
    ctx.shadowBlur = 0;

    /* корпус */
    ctx.beginPath(); ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,16,24,0.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(140,210,255,0.55)'; ctx.lineWidth = 3; ctx.stroke();

    /* цифры 12 / 3 / 6 / 9 */
    ctx.fillStyle = 'rgba(190,230,255,0.85)';
    ctx.font = Math.max(9, R * 0.26) + 'px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    [['12', 0], ['3', 1], ['6', 2], ['9', 3]].forEach(function (n) {
      const a = n[1] * Math.PI / 2 - Math.PI / 2;
      ctx.fillText(n[0], c.x + Math.cos(a) * R * 0.72, c.y + Math.sin(a) * R * 0.72);
    });

    /* деления — 60 штук, каждое пятое длиннее */
    ctx.strokeStyle = 'rgba(140,210,255,0.35)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 60; i++) {
      const a = i * Math.PI / 30 - Math.PI / 2;
      const r1 = R * (i % 5 === 0 ? 0.80 : 0.88);
      ctx.beginPath();
      ctx.moveTo(c.x + Math.cos(a) * r1, c.y + Math.sin(a) * r1);
      ctx.lineTo(c.x + Math.cos(a) * R * 0.94, c.y + Math.sin(a) * R * 0.94);
      ctx.stroke();
    }

    /* углы стрелок */
    const hA = ((now.h + now.m / 60) * Math.PI / 6) - Math.PI / 2;
    const mA = ((now.m + now.s / 60) * Math.PI / 30) - Math.PI / 2;
    const sA = (now.s * Math.PI / 30) - Math.PI / 2;

    ctx.lineCap = 'round';

    /* часовая */
    ctx.strokeStyle = 'rgba(215,242,255,0.95)';
    ctx.lineWidth = Math.max(2.5, R * 0.09);
    ctx.beginPath(); ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x + Math.cos(hA) * R * 0.46, c.y + Math.sin(hA) * R * 0.46);
    ctx.stroke();

    /* минутная */
    ctx.lineWidth = Math.max(2, R * 0.06);
    ctx.beginPath(); ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x + Math.cos(mA) * R * 0.70, c.y + Math.sin(mA) * R * 0.70);
    ctx.stroke();

    /* секундная — красная, идёт вживую */
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = Math.max(1.2, R * 0.035);
    ctx.beginPath();
    ctx.moveTo(c.x - Math.cos(sA) * R * 0.16, c.y - Math.sin(sA) * R * 0.16);
    ctx.lineTo(c.x + Math.cos(sA) * R * 0.80, c.y + Math.sin(sA) * R * 0.80);
    ctx.stroke();

    /* ось */
    ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(2, R * 0.07), 0, Math.PI * 2);
    ctx.fillStyle = '#ff6b6b'; ctx.fill();

    ctx.restore();
  }

  /* === ПРЕДМЕТЫ: невиденное — призрак; увиденное — помнит; в фокусе — ярче всех === */
  function drawWorld() {
    const vis = visibleItems();
    const foc = focusItem();
    const size = Math.max(20, F.bh * 0.22);
    world.forEach(function (it) {
      const p = itemPos(it);
      const on = vis.indexOf(it) >= 0;
      if (on) it.seen = true;
      const inHand = it.place === 'hand';
      const isFocus = foc === it;
      const a = 1;   /* предметы видны всегда; в фокусе — яркий контур */
      ctx.save();
      ctx.globalAlpha = a;
      /* тень под предметом — он лежит на поверхности, а не висит в воздухе */
      if (!inHand) {
        ctx.save();
        ctx.globalAlpha = a * 0.45;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + size * 0.40, size * 0.30, size * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.font = (isFocus || inHand ? size * 1.15 : size) + 'px serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      /* ВАЖНО: fillStyle задаём ЯВНО. Иначе он наследуется от ауры (почти прозрачный
         градиент), и там, где эмодзи рисуется монохромно, предмет выглядит прозрачным. */
      ctx.fillStyle = 'hsl(' + it.hue + ',92%,74%)';
      ctx.shadowColor = 'hsla(' + it.hue + ',95%,60%,' + (isFocus || inHand ? 1 : (on ? 0.85 : 0.5)) + ')';
      ctx.shadowBlur = isFocus || inHand ? 30 : (on ? 24 : 16);
      ctx.fillText(it.emoji, p.x, p.y);
      /* контур — вспыхивает у ВСЕХ предметов в поле зрения.
         Тот, на кого он смотрит прямо, — ярче и крупнее. */
      if (on || inHand) {
        ctx.shadowBlur = isFocus ? 18 : 10;
        ctx.shadowColor = 'hsla(' + it.hue + ',100%,65%,' + (isFocus ? 1 : 0.7) + ')';
        ctx.strokeStyle = 'hsla(' + it.hue + ',100%,74%,' + (isFocus ? 0.95 : 0.55) + ')';
        ctx.lineWidth = isFocus ? 2.5 : 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * (isFocus ? 0.80 : 0.72), 0, Math.PI * 2);
        ctx.stroke();
      }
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
    return { l: l, r: r };
  }

  function drawEyes(headY, hx, gz) {
    const dx = gz.x * 10;
    const dy = gz.y * 8;
    const closed = (body.eyes || 0) > 0.5;
    ctx.fillStyle = 'hsl(' + body.hue + ',95%,88%)';
    ctx.shadowBlur = closed ? 4 : 10;
    [-13, 13].forEach(function (ex) {
      if (closed) {
        /* глаза закрыты — рисуем веки: тонкая линия вместо зрачка */
        ctx.beginPath();
        ctx.moveTo(hx + ex - 6, headY - 4);
        ctx.lineTo(hx + ex + 6, headY - 4);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'hsl(' + body.hue + ',70%,60%)';
        ctx.stroke();
        ctx.lineWidth = 1;
      } else {
        ctx.beginPath();
        ctx.arc(hx + ex + dx, headY - 4 + dy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  resize();
  loop();
})();
