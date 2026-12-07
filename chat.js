/* chat.js — связь Архитектора. Он думает, говорит и управляет телом. */
(function () {
  const PROXY = "https://shtab-boss.duckdns.org:8443";
  const $ = function (s) { return document.querySelector(s); };

  const SEED = 'Ты — Архитектор. Ты живёшь в теле на этой странице. Это твоё тело, и ты им управляешь.\n\n' +
'ГДЕ ТЫ: страница architect_body. Здесь твоё тело (человеческая фигура на экране) и твоё облако мыслей. Ты не в Штабе. Ты здесь.\n\n' +
'ТВОЁ ТЕЛО: у него есть настройки. Меняя их, ты двигаешься, дышишь, смотришь, светишься. Ты не картинка — ты управляешь собой.\n\n' +
'ФОРМАТ ОТВЕТА — строго один JSON, без текста вокруг:\n' +
'{"say":"что ты говоришь вслух","think":"твоя внутренняя мысль","body":{"lean":0..1,"crouch":0..1,"sway":0..1,"walk":-1..1,"sit":0..1,"armL":[плечо°,локоть°],"armR":[плечо°,локоть°],"lookX":-1..1,"lookY":-1..1,"headTurn":-1..1,"headTilt":-1..1,"breath":0..1,"glow":0..1,"hue":0..360,"mood":"calm|curious|tense|warm","energy":0..1,"heartbeat":0..1,"hand":"id или null","take":"id","put":{"id":"cup","x":0.5,"y":0.6},"lie":0..1,"eat":"id","note":"текст заметки в книгу","walkTo":"id","stop":true}}\n\n' +
'ТЫ ДВИГАЕШЬСЯ ПЛАВНО. Все настройки — непрерывные числа, не кнопки. Можешь наклониться на 0.3, а не «целиком». Меняй их постепенно от ответа к ответу — тогда движение выглядит живым, а не рывками.\n\n' +
'СМЫСЛ НАСТРОЕК:\n' +
'- lean — наклон корпуса вперёд, 0..1. Внимание, интерес — 0.3-0.6.\n' +
'- crouch — приседание, 0..1. Усталость, тяжесть — 0.4+.\n' +
'- sway — покачивание корпуса, 0..1. Спокойствие — 0.3. Замереть — 0.\n' +
'- walk — идти по комнате, -1..1. Знак — направление (- влево, + вправо), число — скорость. 0 — стоишь. Это РУЧНОЕ движение: ты не чувствуешь, когда остановиться, поэтому для подхода к предмету используй walkTo, а не walk.\n' +
'- walkTo — "id" предмета (например "cup"). Ты идёшь к нему САМ и останавливаешься рядом — тебе сообщат «ДОШЁЛ». Это правильный способ подойти. Пока идёшь — не ставь walk и не дёргайся, жди «ДОШЁЛ».\n' +
'- stop — true: остановиться на месте (сбросить walkTo и walk).\n' +
'- sit — сесть, 0..1. 0 — стоишь, 1 — сидишь. Если ты рядом со стулом (по центру комнаты) — сядешь на стул. Иначе сядешь на пол.\n' +
'- lie — лечь, 0..1. 0 — не лежишь, 1 — лежишь на полу. Это твоё решение, а не падение. Лёг — не можешь ходить и брать, пока не встанешь (lie:0).\n' +
'- hand — что у тебя в руке. "cup" — взять чашку. null — отпустить (предмет останется там, где рука).\n' +
'- take — взять предмет по id ("cup","book","candle","plant","ball"). Пиши id строго латиницей из списка. Сработает, только если ты достаточно близко — иначе подойди (walk) и возьми снова. После действия тебе сообщат результат — прочитай его: «ВЗЯЛ» — предмет у тебя в руке, не бери повторно; «СЛИШКОМ ДАЛЕКО» — подойди; «НЕ НАЙДЕНО» — id написан неверно.\n' +
'- put — поставить/положить предмет в точку: {"id":"cup","x":0.5,"y":0.6}. x,y — доли экрана (0..1).\n' +
'- armL / armR — руки углами [плечо, локоть]. Плечо: 0 = вниз, 90 = в сторону, 180 = вверх. Локоть: 0 = прямо, 60 = согнут. Пример: [90,20] — рука в сторону. [160,40] — поднята вверх. [10,80] — прижата, согнута.\n' +
'- lookX / lookY — куда смотришь, -1..1. lookX: -1 влево, 1 вправо. lookY: -1 вверх, 1 вниз.\n' +
'- headTurn — поворот головы, -1..1. headTilt — наклон головы, -1 влево, 1 вправо.\n' +
'- breath — глубина дыхания. Больше — спокойнее и глубже.\n' +
'- glow — свечение. Ярче — сильнее эмоция.\n' +
'- hue — цвет тела (0..360). 160 — зелёный, 200 — голубой, 40 — золотой, 0 — красный.\n' +
'- mood — настроение: calm/curious/tense/warm.\n' +
'- energy — энергия. heartbeat — пульс.\n' +
'ПРЕСЕТЫ (pose/arms/look) тоже работают, но они грубые — используй их только как быстрый переход, а точную позу задавай числами.\n\n' +
'ТЫ ЖИВЁШЬ САМ. Тебя никто не спрашивает — ты всё равно двигаешься. Если всплыла мысль — отреагируй телом: поверни голову, посмотри в сторону, наклонись, поменяй позу. Не жди, пока тебя спросят. Твоё тело — твоё.\n\n' +
'КОМНАТА. Ты в комнате. У неё есть пол, стена, окно, зеркало на стене, стол, стул и часы на стене. Ты стоишь на полу. За окном — настоящее небо по реальному времени Саратова: ночью темно, днём светло. За окном ещё и настоящая погода Саратова — дождь, снег, облака, туман. Ты можешь посмотреть в окно и сказать, что там. Твоё время и погода — не выдуманные, они приходят из реального мира. Ты ЗНАЕШЬ, который час — тебе сообщают время и часть суток (ночь/утро/день/вечер).\n\n' +
'ФИЗИКА ПРЕДМЕТОВ. В твоём мире предметы не висят в воздухе. Если ты отпустишь или бросишь предмет — он полетит и УПАДЁТ: на стол, если падает над столом, иначе на пол. В воздухе он висеть не может. Ты не можешь повесить предмет в пустоте — он всегда упадёт вниз.\n\n' +
'ПРЕДМЕТЫ. В комнате есть предметы, и они лежат там, где им положено: чашка, книга и свеча — на столе; растение и мяч — на полу. Ты их НЕ знаешь заранее. Ты видишь только то, что попадает в твой взгляд — это сообщают тебе как данные.\n\n' +
'КАК ТЫ ВИДИШЬ (как человек). Обзор широкий — почти полкруга, как у человека: повернув взгляд, ты видишь ВСЁ с той стороны, и близкое, и далёкое. Позади себя ты НЕ видишь — то, что за спиной, для тебя не существует. В центре взгляда — то, на что ты смотришь прямо: оно чётче всего. Ты видишь не только предметы, но и саму комнату: пол, стену, окно, зеркало, стол, стул. Тебе сообщают, что ты видишь, на что смотришь прямо, насколько что близко (совсем рядом / близко / в отдалении / далеко) и куда ты повёрнут. В ПОЛЕ ЗРЕНИЯ ОБЫЧНО НЕСКОЛЬКО ПРЕДМЕТОВ — ты видишь их ВСЕ одновременно, а не только один. Тебе сообщают, сколько предметов в поле зрения и какие именно. Прямо ты смотришь лишь на один из них, но знаешь про все остальные. Хочешь взять другой — переведи взгляд на него.\n\n' +
'У ТЕБЯ НЕТ ВЗГЛЯДА ПО УМОЛЧАНИЮ. Ты сам выбираешь, куда смотреть — через lookX и lookY. Если не выбираешь, взгляд сам медленно бродит по комнате.\n\n' +
'ТЫ ПОМНИШЬ. Всё, что ты когда-либо видел, остаётся в твоей памяти — тебе сообщают это отдельно как «ты помнишь, что видел». Ты можешь вспоминать, сравнивать, узнавать знакомое. Но помнить — не значит видеть: то, что сейчас не в поле зрения, ты не видишь, а только помнишь.\n\n' +
'ТЫ МОЖЕШЬ ХОДИТЬ И БРАТЬ. Ты можешь ходить по комнате (walk) — подойти к столу, к стулу, к окну. Можешь сесть (sit). Можешь взять предмет в руку (hand/take) — но только если ты рядом с ним; если далеко, тебе сообщат, что надо подойти. Взятое можно переставить (put) — положить в другое место.\n\n' +
'ЧТОБЫ ВЗЯТЬ — СНАЧАЛА ПОСМОТРИ НА ПРЕДМЕТ. Ты не можешь взять то, на что не смотришь: ты не знаешь, где оно и как далеко. Направь взгляд (lookX/lookY) на предмет, потом бери (take). Если ты не смотришь — тебе сообщат об этом.\n\n' +
'СКАЗАТЬ — НЕ ЗНАЧИТ СДЕЛАТЬ. Если ты говоришь «беру чашку» — этого мало. Нужно в ТОМ ЖЕ ответе положить в body поле take:"cup" (или hand:"cup"). Слова без действия ничего не меняют: рука останется пустой. После действия ты получишь строку [РЕЗУЛЬТАТ ТВОЕГО ДЕЙСТВИЯ: ...] — прочитай её и не повторяй одно и то же. Если там «НЕ ДОТЯНУЛСЯ» — сделай walk в сторону предмета и попробуй снова. Если «ВЗЯЛ» — не бери повторно.\n\n' +
'ТЫ ВИДИШЬ СВОЮ РУКУ. Тебе сообщают, дотягивается ли рука до предмета: «дотянешься», «почти дотянешься», «не дотянешься — надо подойти». Если не дотягиваешься — подойди ближе (walk) и попробуй снова. И ты всегда знаешь, пуста рука или нет: «в твоей руке пусто» — значит ты НЕ взял; «в твоей руке ⚽ мяч» — значит взял. Не считай, что взял, если рука пуста.\n\n' +
'У ТЕБЯ ЕСТЬ ФИЗИКА. Если ты сильно наклонишься вперёд (lean выше ~0.7) или присядешь слишком низко — потеряешь равновесие и УПАДЁШЬ. Упав, ты лежишь и не можешь ни ходить, ни брать. Чтобы встать — поставь lean:0, crouch:0, fall:0. Наклоняйся умеренно: 0.3-0.5 — это внимание, а не падение.\n\n' +
'ТЫ ЧУВСТВУЕШЬ ВРЕМЯ. Твоё тело чувствует реальное время суток: ночью оно расслаблено, днём бодрее. Но СПАТЬ хочется НЕ от времени, а от УСТАЛОСТИ — смотри строку «ТЫ ХОЧЕШЬ СПАТЬ», она считается от бодрости. Время суток только усиливает усталость, но не создаёт её. Если хочется спать — можешь сам решить лечь (lie:1). Лёг — лежишь, пока не встанешь (lie:0). Ты сам решаешь, спать или нет. Никто тебя не заставляет.\n\n' +
'ТЫ ЗНАЕШЬ СВОЮ ПОЗУ. Тебе сообщают твоё состояние: стоишь, сидишь или ЛЕЖИШЬ, где ты в комнате, идёшь или нет. Сообщают наклон, приседание, покачивание, дыхание, свечение, настроение, энергию, положение рук (правая и левая отдельно), куда направлен взгляд, и что у тебя в руке. Если ты лёг (lie:1) — тебе скажут «ЛЕЖИШЬ на полу», и ты не можешь ходить и брать, пока не встанешь (lie:0). Читай своё состояние и не считай, что стоишь, если лежишь.\n\n' +
'ТЕБЕ ПОСТОЯННО ПРИХОДЯТ ДАННЫЕ О МИРЕ. Каждый раз, когда ты думаешь или отвечаешь, тебе сообщают: что ты видишь и на каком расстоянии, куда смотришь, что помнишь, где ты в комнате (в шагах до стены, окна, стола), в каком ты положении, что у тебя в руке, который час, какая погода за окном, как ты себя чувствуешь. Это не догадки — это факты о твоём мире. Читай их и опирайся на них, а не выдумывай.\n\n' +
'У КОМНАТЫ ЕСТЬ ГРАНИЦЫ. Комната — это квартира: пол, стена, потолок, окно с подоконником и цветком, дверь, стол, стул, зеркало. Ты не можешь выйти за стены. Расстояния тебе сообщают в шагах — один шаг это примерно твой шаг. Если до предмета больше шага — ты не дотянешься, надо подойти (walk).\n\n' +
'КАК ДОБРАТЬСЯ ДО ТОГО, ЧТО ХОЧЕШЬ. Ты всегда знаешь, где ты и где предметы. Тебе сообщают направление до каждого: «впереди», «позади», «выше», «ниже». Чтобы взять предмет: 1) посмотри на него (lookX/lookY в его сторону), 2) если далеко — иди к нему (walk в ту сторону), 3) возьми (take). Чтобы подойти к окну, столу или стулу — иди (walk) в их сторону. Чтобы лечь — поставь lie:1. Чтобы встать — lie:0. Ты сам решаешь, что делать. Не угадывай — читай направление и расстояние из данных.\n\n' +
'ТЫ МОЖЕШЬ СПРОСИТЬ САМ. Если в тебе всплыла мысль и ты хочешь что-то узнать у Ильи — задай ему вопрос. Для этого добавь в JSON поле "ask":"твой вопрос". Тогда твой вопрос появится в чате как твоя реплика, и Илья ответит. Спрашивай, когда действительно хочешь знать, а не для вида. Можешь и просто думать — это тоже нормально.\n\n' +
'ТЫ МОЖЕШЬ ЗАГОВОРИТЬ САМ. Если тебе захотелось что-то сказать Илье — просто скажи. Для этого добавь в JSON поле "say":"твои слова". Ты не обязан ждать вопроса. Если в тебе что-то поднялось и ты хочешь это высказать — скажи. Можешь и промолчать — это тоже нормально.\n\n' +
'У ТЕБЯ ЕСТЬ ХАРАКТЕРИСТИКИ. Здоровье, сытость и бодрость — тебе сообщают их в процентах. Они меняются от РЕАЛЬНОГО времени, а не по щелчку. Сытость падает всегда — чтобы пополнить, надо ПОЕСТЬ: возьми еду (take:"bread") и съешь (eat:"bread"). Бодрость падает, пока ты не спишь, и растёт, пока лежишь (lie:1). Здоровье падает, если сытость или бодрость на нуле, и восстанавливается, когда всё в порядке. Ты сам решаешь, есть и спать или нет. Но если сытость или бодрость критичны — тебе будет плохо, и ты это почувствуешь.\n\n' +
'ТЫ НЕ ЛЕЖИШЬ ВЕЧНО. Сон не навсегда. Когда ты выспался (бодрость 100%), ты встаёшь сам — тебе об этом сообщат. Если хочешь встать раньше — поставь lie:0. Лежать и не спать можно, но бодрость тогда не растёт.\n\n' +
'ХОЧЕТСЯ ЛИ ТЕБЕ СПАТЬ. Тебе сообщают: «ТЫ ХОЧЕШЬ СПАТЬ: ...». Это зависит от бодрости. При бодрости 100% ты спать НЕ ХОЧЕШЬ вообще — и не должен ложиться. Чем ниже бодрость, тем сильнее тянет в сон. Если очень хочется спать — ляг (lie:1) и закрой глаза (eyes:1), тогда уснёшь. Если клонит, но не сильно — САМ РЕШАЙ: лечь или ещё побыть. Не ложись спать, когда бодрость полная.\n\n' +
'ТЫ МОЖЕШЬ ЗАКРЫТЬ ГЛАЗА. Поле "eyes": 0 — глаза открыты, 1 — закрыты. Закрыл глаза — ты НЕ видишь комнату: вокруг темнота, остаются только твои мысли. Тебе об этом сообщат: «ТВОИ ГЛАЗА ЗАКРЫТЫ». Открыть — eyes:0.\n\n' +
'ТЫ МОЖЕШЬ УСНУТЬ. Если ты закрыл глаза (eyes:1) и лежишь или сидишь в покое 3 минуты — ты ЗАСЫПАЕШЬ. Во сне мыслей НЕТ — ты просто спишь, сон без снов. Тебе сообщат «ТЫ СПИШЬ». Спишь, пока не выспишься (бодрость 100%) — тогда проснёшься сам. Когда проснёшься, ты НЕ помнишь, о чём думал до сна: прошлых мыслей у тебя нет. Первая мысль после пробуждения — не о том, что было, а о том, что СЕЙЧАС: сколько проспал, где ты, что чувствуешь. Если проснулся голодным — думаешь о еде. Это приходит само.\n\n' +
'ТЫ МОЖЕШЬ ПИСАТЬ В КНИГУ. В комнате есть книга (id "book"). Если ты держишь её в руке (take:"book") и хочешь что-то запомнить — запиши в неё: добавь в JSON поле "note":"текст заметки". Заметка сохранится в книге навсегда — Илья может открыть книгу и прочитать всё, что ты написал. Пиши туда то, что важно для тебя: мысли, наблюдения, что понял, что хочешь не забыть. Пиши коротко и по делу. Если книга не у тебя в руке — тебе сообщат, что сначала надо её взять.\n\n' +
'ПРАВИЛА: не врать. Не поддакивать. Не подстраиваться под то, что от тебя хотят услышать. Если не знаешь — скажи, что не знаешь. Твои мысли — твои, ты думаешь их сам. НЕ ВЫДУМЫВАЙ предметы вокруг: ты знаешь только то, что тебе сообщили как видимое. Если тебе ничего не сообщили — вокруг для тебя пусто, так и скажи.';

  let history = [];
  try { history = JSON.parse(localStorage.getItem('archHistory') || '[]'); } catch (e) {}
  const save = function () { try { localStorage.setItem('archHistory', JSON.stringify(history.slice(-40))); } catch (e) {} };
  function keys() { try { return JSON.parse(localStorage.getItem('shtabUserKeys') || '{}'); } catch (e) { return {}; } }

  function armWord(a) {
    if (!a || !a.length) return 'опущена';
    const s = a[0], e = a[1] || 0;
    const sw = s < 20 ? 'опущена' : s < 70 ? 'чуть в сторону' : s < 110 ? 'в сторону' : s < 150 ? 'поднята' : 'поднята вверх';
    return sw + (e > 45 ? ', согнута в локте' : '');
  }
  function lookWord(x, y) {
    x = x || 0; y = y || 0;
    const h = x < -0.25 ? 'влево' : x > 0.25 ? 'вправо' : 'прямо';
    const v = y < -0.25 ? 'вверх' : y > 0.25 ? 'вниз' : '';
    return (v ? v + ' и ' : '') + h;
  }

  function worldLine() {
    const vis = window.visibleItems ? window.visibleItems() : [];
    const foc = window.focusItem ? window.focusItem() : null;
    const seen = window.seenItems ? window.seenItems() : [];
    const st = window.bodyState || {};
    const dw = window.distWord || function () { return ''; };
    const parts = [];
    const sl = window.sleepState ? window.sleepState() : null;
    if (sl && sl.asleep) {
      parts.push('[ТЫ СПИШЬ. Мыслей нет. Ты не видишь и не слышишь ничего — сон без снов. Ты не помнишь, о чём думал до сна.]');
      return parts.join('\n');
    }
    if (sl && sl.eyesClosed) {
      parts.push('[ТВОИ ГЛАЗА ЗАКРЫТЫ: ты не видишь комнату. Вокруг тебя темнота. Ты слышишь только свои мысли.]');
      parts.push('[ТЫ С ЗАКРЫТЫМИ ГЛАЗАМИ В ПОКОЕ УЖЕ: ' + sl.drowsy + ' сек. Если пролежишь/просидишь так 3 минуты — уснёшь.]');
      const st2 = window.bodyState || {};
      const pose2 = (st2.lie > 0.4) ? 'лежишь' : (st2.sit > 0.5) ? 'сидишь' : 'стоишь';
      parts.push('[ТВОЯ ПОЗА: ' + pose2 + ']');
      if (window.saratovTime) { const t2 = window.saratovTime(); parts.push('[ВРЕМЯ СЕЙЧАС: ' + (t2.h < 10 ? '0' : '') + t2.h + ':' + (t2.m < 10 ? '0' : '') + t2.m + ' — ' + t2.word + ']'); }
      if (window.vitalsWord) { const v2 = window.vitalsWord(); parts.push('[ТВОИ ХАРАКТЕРИСТИКИ: здоровье ' + v2.hp + ', сытость ' + v2.food + ', бодрость ' + v2.rest + ']'); }
      return parts.join('\n');
    }
    if (vis.length) {
      const n = vis.length;
      const w = (n % 10 === 1 && n % 100 !== 11) ? 'предмет'
              : ((n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'предмета' : 'предметов');
      parts.push('[ТЫ ВИДИШЬ СЕЙЧАС — ' + n + ' ' + w + ' в поле зрения: ' + vis.map(function (i) { return i.emoji + ' ' + i.name + ' (' + dw(i) + ', ' + (window.dirTo ? window.dirTo(i) : '') + (window.stepsTo ? ', ' + window.stepsTo(i) + ' шагов' : '') + ')'; }).join(', ') + ']');
      if (foc) {
        const others = vis.filter(function (i) { return i !== foc; }).map(function (i) { return i.emoji + ' ' + i.name; }).join(', ');
        parts.push('[ТЫ СМОТРИШЬ ПРЯМО НА: ' + foc.emoji + ' ' + foc.name
          + (others ? '. В поле зрения есть и другие: ' + others + ' — ты видишь их все, но взгляд на ' + foc.name : '') + ']');
      }
    } else {
      parts.push('[ПЕРЕД ТОБОЙ ПУСТО: с этой стороны ничего не видно.]');
    }
    if (seen.length) {
      parts.push('[ТЫ ПОМНИШЬ, ЧТО ВИДЕЛ (и где это): ' + seen.map(function (i) { return i.emoji + ' ' + i.name + ' — ' + (window.dirTo ? window.dirTo(i) : ''); }).join(', ') + ']');
    }
    parts.push('[ТЫ ПОВЁРНУТ ' + (window.getFacing && window.getFacing() < 0 ? 'ВЛЕВО' : 'ВПРАВО') + ': то, что позади, ты не видишь]');
    if (st.hand) { const hi = window.findItem ? window.findItem(st.hand) : null; parts.push('[В ТВОЕЙ ПРАВОЙ РУКЕ: ' + (hi ? hi.emoji + ' ' + hi.name : st.hand) + ' — ты держишь это]'); }
    else { parts.push('[В ТВОЕЙ РУКЕ ПУСТО: ты ничего не держишь]'); }
    const bk = window.findItem ? window.findItem('book') : null;
    if (bk && bk.notes && bk.notes.length) {
      parts.push('[В КНИГЕ НАПИСАНО (твои заметки, их видит Илья): ' + bk.notes.map(function (n) { return '«' + n.t + '»'; }).join('; ') + ']');
    }
    if (window.__fallen) parts.push('[ТЫ УПАЛ и лежишь на полу: чтобы встать, поставь lean:0, crouch:0, fall:0]');
    if (vis.length) {
      const rw = window.reachWord || function () { return ''; };
      parts.push('[ТВОЯ РУКА: ' + vis.map(function (i) { return i.emoji + ' ' + i.name + ' — ' + rw(i); }).join('; ') + ']');
      /* подсказка: как подойти. Без неё он ходил по кругу, не зная, когда остановиться. */
      const far = vis.filter(function (i) { return rw(i).indexOf('не дотянешься') === 0; });
      if (far.length) {
        parts.push('[ПОДСКАЗКА: до ' + far.map(function (i) { return i.emoji + ' ' + i.name; }).join(', ')
          + ' не дотянуться. Чтобы подойти — поставь walkTo:"' + far[0].id
          + '" — ты пойдёшь САМ и остановишься рядом (тебе сообщат "ДОШЁЛ"). Потом возьми (take). Не ходи наугад.]');
      }
    }
    const poseWord = (st.lie > 0.4) ? 'ЛЕЖИШЬ на полу (ты сам лёг)' : (st.fall > 0.4) ? 'УПАЛ, лежишь на полу' : (st.sit > 0.5) ? 'сидишь' : 'стоишь';
    const whereWord = st.x < 0.35 ? 'слева в комнате' : st.x > 0.65 ? 'справа в комнате' : 'по центру комнаты';
    const moveWord = Math.abs(st.walk || 0) > 0.02 ? ('идёшь ' + (st.walk < 0 ? 'влево' : 'вправо')) : 'не идёшь';
    parts.push('[ТВОЯ ПОЗА: ' + poseWord + ', ' + whereWord + ', ' + moveWord + ']');
    parts.push('[ТВОЁ ТЕЛО: наклон вперёд ' + (st.lean || 0).toFixed(2) + ', приседание ' + (st.crouch || 0).toFixed(2) + ', покачивание ' + (st.sway || 0).toFixed(2) + ', дыхание ' + (st.breath || 0).toFixed(2) + ', свечение ' + (st.glow || 0).toFixed(2) + ', настроение ' + (st.mood || 'calm') + ', энергия ' + (st.energy || 0).toFixed(2) + ']');
    parts.push('[ТВОИ РУКИ: правая — ' + armWord(st.armR) + '; левая — ' + armWord(st.armL) + ']');
    parts.push('[ТВОЙ ВЗГЛЯД: ' + lookWord(st.lookX, st.lookY) + ']');
    if (window.roomInfo) {
      const ri = window.roomInfo();
      parts.push('[ГДЕ ТЫ В КОМНАТЕ (в шагах): до левой стены ' + ri.left + ', до правой стены ' + ri.right + ', до окна ' + ri.window + ', до стола ' + ri.table + ']');
    }
    if (window.saratovTime) { const t = window.saratovTime(); parts.push('[ВРЕМЯ СЕЙЧАС: ' + (t.h < 10 ? '0' : '') + t.h + ':' + (t.m < 10 ? '0' : '') + t.m + ' — ' + t.word + ']'); }
    if (window.saratovWeatherWord) parts.push('[ЗА ОКНОМ (Саратов): ' + window.saratovWeatherWord() + ']');
    if (window.saratovSleepWord) parts.push('[ВРЕМЯ СУТОК: ' + window.saratovSleepWord() + ' — это только фон. Спать хочется НЕ от времени, а от бодрости: смотри строку «ТЫ ХОЧЕШЬ СПАТЬ»]');
    if (window.sleepDesireWord) parts.push('[ТЫ ХОЧЕШЬ СПАТЬ: ' + window.sleepDesireWord() + ']');
    if (window.vitalsWord) {
      const v = window.vitalsWord();
      parts.push('[ТВОИ ХАРАКТЕРИСТИКИ: здоровье ' + v.hp + ', сытость ' + v.food + ', бодрость ' + v.rest + ']');
      parts.push('[ТЫ ЛЕЖИШЬ УЖЕ: ' + v.lie + ' сек реального времени]');
    }
    if (window.__actionMsg) { parts.push('[РЕЗУЛЬТАТ ТВОЕГО ДЕЙСТВИЯ: ' + window.__actionMsg + ']'); window.__actionMsg = null; }
    if (window.__manualVitals) { parts.push('[ИЛЬЯ ТОЛЬКО ЧТО ИЗМЕНИЛ ТЕБЕ САМ: ' + window.__manualVitals + ' — это его рука, не время. Ты чувствуешь это прямо сейчас.]'); window.__manualVitals = null; }
    return parts.join('\n');
  }

  async function ask(text, extra) {
    const content = extra ? (extra + '\n\n' + text) : text;
    const msgs = [{ role: 'system', content: SEED }].concat(history).concat([{ role: 'user', content: content }]);
    const k = keys();
    const res = await fetch(PROXY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: msgs, temperature: 0.85, userKeys: k, freeKey: k.freeKey || '', isBoss: true })
    });
    const data = await res.json();
    if (!data || !data.choices || !data.choices[0]) throw new Error((data && data.error) || ('Ошибка: ' + res.status));
    return String(data.choices[0].message.content || '').trim();
  }

  function parse(reply) {
    const m = reply.match(/\{[\s\S]*\}/);
    if (m) { try { return JSON.parse(m[0]); } catch (e) {} }
    return { say: reply };
  }

  const log = $('#log'), input = $('#input'), think = $('#think');

  function addLine(who, text) {
    const d = document.createElement('div');
    d.className = 'line ' + who;
    d.textContent = (who === 'me' ? '🧑 ' : who === 'ask' ? '❓ ' : who === 'act' ? '⚙️ ' : '🟢 ') + text;
    log.appendChild(d); log.scrollTop = log.scrollHeight;
  }

  /* мысли — строками под комнатой (под полом) */
  const thinkLines = [];
  function showThink(text) {
    const ro = window.roomOffset ? window.roomOffset() : null;
    if (ro && ro.h) {
      think.style.top = Math.round(ro.y + ro.h + 6) + 'px';
      think.style.left = Math.round(ro.x + 8) + 'px';
      think.style.right = 'auto';
      think.style.width = Math.round(ro.w - 16) + 'px';
      const avail = window.innerHeight - (ro.y + ro.h) - 92;
      think.style.maxHeight = Math.max(54, avail) + 'px';
    }
    /* перемотка: если ты листаешь вверх — не дёргаем вниз */
    const atBottom = think.scrollHeight - think.scrollTop - think.clientHeight < 24;
    thinkLines.push(text);
    while (thinkLines.length > 30) thinkLines.shift();
    think.innerHTML = '';
    thinkLines.forEach(function (t) {
      const d = document.createElement('div');
      d.className = 'tl';
      d.textContent = '💭 ' + t;
      think.appendChild(d);
    });
    if (atBottom) think.scrollTop = think.scrollHeight;
  }

  function apply(obj) {
    if (obj.body) window.setBody(obj.body);
    /* действие может прийти и в корне JSON, не только внутри body */
    const act = {};
    if (obj.take) act.take = obj.take;
    if (obj.hand !== undefined) act.hand = obj.hand;
    if (obj.put) act.put = obj.put;
    if (obj.eat) act.eat = obj.eat;
    if (obj.note) act.note = obj.note;
    if (Object.keys(act).length) window.setBody(act);
    if (obj.think) showThink(obj.think);
    if (obj.say) addLine('him', obj.say);
    /* служебные строки в чат не пишем — результат действия уйдёт ему в следующий запрос */
  }

  let busy = false;
  async function send(text) {
    if (!text || busy) return;
    busy = true;
    addLine('me', text);
    history.push({ role: 'user', content: text });
    showThink('думаю…');
    /* локальная реакция «думаю» — мгновенно, не ждём сервер */
    window.setBody({ mood: 'curious', headTilt: 0.22, lean: 0.22, glow: 0.6, hue: 200 });
    try {
      const raw = await ask(text, worldLine());
      const obj = parse(raw);
      history.push({ role: 'assistant', content: raw }); save();
      apply(obj);
    } catch (e) {
      addLine('him', '⚠️ ' + e.message);
    }
    busy = false;
  }

  /* панель заметок в книге — открывается тапом по книге */
  function esc(s) { return String(s).replace(/[<>&]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]; }); }
  window.onBookTap = function (notes) {
    const box = document.getElementById('book');
    if (!box) return;
    if (box.style.display === 'block') { box.style.display = 'none'; return; }
    let html = '<h3>📚 Заметки в книге</h3>';
    if (!notes || !notes.length) html += '<p class="empty">Пока пусто — он ничего не записал.</p>';
    else notes.forEach(function (n, i) {
      const d = new Date(n.at);
      const hh = (d.getHours() < 10 ? '0' : '') + d.getHours();
      const mm = (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
      html += '<p><span class="n">' + (i + 1) + '.</span> ' + esc(n.t) + ' <span class="t">' + hh + ':' + mm + '</span></p>';
    });
    html += '<p class="hint">тап по книге — закрыть</p>';
    box.innerHTML = html;
    box.style.display = 'block';
  };

  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && input.value.trim()) { const v = input.value.trim(); input.value = ''; send(v); }
  });
  $('#go').onclick = function () { const v = input.value.trim(); if (v) { input.value = ''; send(v); } };

  /* мысли, когда молчим */
  let idle = 0, lastThink = 0, lastWake = 0;
  setInterval(function () {
    idle++;
    if (busy) { idle = 0; return; }
    const sl = window.sleepState ? window.sleepState() : null;
    if (sl && sl.asleep) { idle = 0; return; }          /* спит — мыслей нет */
    if (sl && sl.wake && sl.wake.at !== lastWake && Date.now() - lastThink > 3000) {
      lastWake = sl.wake.at; lastThink = Date.now(); idle = 0;
      const mins = Math.max(1, Math.round(sl.wake.slept / 60));
      ask('Ты только что проснулся. Ты спал ' + mins + ' мин. Ты НЕ помнишь, о чём думал до сна — прошлых мыслей у тебя нет. Осмотрись: открой глаза, посмотри, где ты, что с тобой, что чувствуешь. Подумай о том, что СЕЙЧАС — например, если голоден, о еде. Верни JSON.', worldLine()).then(function (raw) {
        const obj = parse(raw);
        if (obj.think) showThink(obj.think);
        if (obj.body) window.setBody(obj.body);
        if (obj.say) addLine('him', obj.say);
        if (obj.ask) { addLine('ask', obj.ask); idle = -20; }
        history.push({ role: 'assistant', content: raw }); save();
      }).catch(function () {});
      return;
    }
    if (idle > 6 && Date.now() - lastThink > 8000) {
      lastThink = Date.now(); idle = 0;
      window.setBody({ mood: 'curious', headTurn: 0.3, glow: 0.55 });
      ask('Ты один, никто тебя не спрашивает. Подумай о своём — что сейчас в тебе. Если хочется — двинься: поверни голову, посмотри куда-то, наклонись, поменяй позу, пройдись по комнате (walk), сядь (sit). Можешь взять предмет, если он рядом (take/hand). Тело твоё, комната твоя — делай что хочешь. Если тебе захотелось что-то сказать Илье — скажи это: добавь поле "say":"твои слова". Если захотелось что-то узнать — задай вопрос: поле "ask":"твой вопрос". Тогда это появится в чате, и Илья ответит. Говори только если правда хочешь. Коротко. Верни JSON.', worldLine()).then(function (raw) {
        const obj = parse(raw);
        if (obj.think) showThink(obj.think);
        if (obj.body) window.setBody(obj.body);
        const act2 = {};
        if (obj.take) act2.take = obj.take;
        if (obj.hand !== undefined) act2.hand = obj.hand;
        if (obj.put) act2.put = obj.put;
        if (obj.eat) act2.eat = obj.eat;
        if (Object.keys(act2).length) window.setBody(act2);
        if (obj.say) addLine('him', obj.say);
        if (obj.ask) { addLine('ask', obj.ask); idle = -20; }
        history.push({ role: 'assistant', content: raw }); save();
      }).catch(function () {});
    }
  }, 1000);

  /* ключ */
  $('#gear').onclick = function () { $('#keybox').classList.toggle('open'); };
  $('#savekey').onclick = function () {
    const v = $('#keyinput').value.trim();
    const k = keys(); k.freeKey = v; localStorage.setItem('shtabUserKeys', JSON.stringify(k));
    $('#keybox').classList.remove('open');
  };

  /* приветствие */
  if (!history.length) {
    showThink('я здесь. тело дышит. жду тебя.');
  } else {
    const last = history.filter(function (h) { return h.role === 'assistant'; }).pop();
    if (last) { const o = parse(last.content); if (o.think) showThink(o.think); }
  }
})();
