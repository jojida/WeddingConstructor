/* ============================================================
   SCRIPT.JS — свадебное приглашение «Создание семьи»
   Подстановка данных конструктора без изменения дизайна:
   URL-параметры (страница гостя) + postMessage('wc:data') (живое превью).
   Ключи данных == data-edit в index.html == id полей в constants.ts.

   Заставка — видео пары (assets/intro-portrait.mp4 для экрана стоя,
   intro-wide.mp4 для широкого): у гостя играет поверх обложки с первого
   кадра и растворяется в ней — последний кадр ролика и есть фото обложки
   (или своё фото пары). Нет её в редакторе (там — по кнопке на обложке),
   при intro=0 (не входит в тариф), при «меньше движения» и с общим
   конвертом вместо неё. Ролик не запустился сам (режим энергосбережения
   iPhone) — сразу обложка и кнопка «посмотреть ещё раз» в углу.
   ============================================================ */
(function () {
  'use strict';

  var ROOT = document.documentElement;
  var Q = new URLSearchParams(window.location.search);
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EDITING = Q.get('editing') === '1';
  // intro=0 — анимация открытия не входит в тариф: обложка сразу в финале, как в редакторе
  var NO_INTRO = Q.get('intro') === '0';

  var STATE = {
    apiBase: '', slug: '', guestToken: '', guestName: '',
    date: '2027-06-19', time: '15:00',
    groom: 'Кирилл', bride: 'Полина',
    scheduleSig: '',
    looksSeen: false,       // данные дресс-кода уже приходили (дальше правки переключают вкладку)
    paraSig: {}
  };

  var A = 'assets/';
  var ICONS = [A + 'ic-glasses.svg', A + 'ic-rings.svg', A + 'ic-camera.svg', A + 'ic-dinner.svg', A + 'ic-cake.svg', A + 'ic-sparkle.svg'];
  var DEFAULT_SCHEDULE = [
    { time: '15:00', title: 'Сбор гостей', icon: A + 'ic-glasses.svg' },
    { time: '15:30', title: 'Торжественная регистрация', icon: A + 'ic-rings.svg' },
    { time: '16:30', title: 'Фотосессия', icon: A + 'ic-camera.svg' },
    { time: '17:30', title: 'Праздничный ужин', icon: A + 'ic-dinner.svg' },
    { time: '21:00', title: 'Свадебный торт', icon: A + 'ic-cake.svg' },
    { time: '23:00', title: 'Финал вечера', icon: A + 'ic-sparkle.svg' }
  ];
  // Наряды дресс-кода по умолчанию (как в constants.ts: dressCodeColors / menColors)
  var DEFAULT_WOMEN = ['#a9c9ee', '#a6dcc6', '#f4e6b8', '#cbbfe6', '#f3c6cf'];
  var DEFAULT_MEN = ['#e8dcc6', '#9fb9d6', '#5d7d9b', '#2d3e57'];
  var ACH_ICONS = [A + 'ic-heart.svg', A + 'ic-plane.svg', A + 'ic-home.svg', A + 'ic-rings.svg', A + 'ic-sparkle.svg', A + 'ic-camera.svg'];

  var MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var MONTHS_NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  var WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

  /* ─── Утилиты ─────────────────────────────────────── */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function safeHref(value) {
    if (typeof value !== 'string') return '#';
    try {
      var parsed = new URL(value, window.location.href);
      return /^(https?:|mailto:|tel:)$/.test(parsed.protocol) ? parsed.href : '#';
    } catch (_) { return '#'; }
  }

  function imageUrl(url) {
    if (typeof url !== 'string' || /[<>"\x00-\x20]/.test(url)) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) && !/^(https?:|blob:|data:image\/(png|jpeg|gif|webp);base64,)/i.test(url)) return '';
    if (!url) return '';
    if (/^https?:\/\//.test(url) || url.indexOf('data:') === 0 || url.indexOf('blob:') === 0) return url;
    if (url.indexOf('/invite/') === 0) return url;
    if (url.indexOf('assets/') === 0) return url;
    if (url.charAt(0) === '/') return (STATE.apiBase || '') + url;
    return url;
  }

  // Иконка пункта: картинка (из набора или загруженная) — иначе эмодзи/символ
  function isImageIcon(s) {
    return typeof s === 'string' && (/\.(webp|png|jpe?g|svg|gif)(\?|$)/i.test(s) || /^(https?:|data:image|blob:|\/)/.test(s));
  }

  function setAll(selector, text) {
    document.querySelectorAll(selector).forEach(function (el) { if (el.textContent !== text) el.textContent = text; });
  }

  function setRichText(key, value) {
    if (value == null || value === '') return;
    document.querySelectorAll('[data-edit="' + key + '"]').forEach(function (el) {
      el.innerHTML = escapeHtml(value).replace(/\n/g, '<br>');
    });
  }

  // Необязательная строка: пустое значение убирает её (CSS :empty)
  function setOptText(key, value) {
    if (typeof value !== 'string') return;
    document.querySelectorAll('[data-edit="' + key + '"]').forEach(function (el) {
      el.innerHTML = escapeHtml(value.trim()).replace(/\n/g, '<br>');
    });
  }

  // Текст абзацами: каждая строка = абзац. Тот же текст не перестраиваем
  function setParagraphs(key, value) {
    if (typeof value !== 'string' || !value.trim() || STATE.paraSig[key] === value) return;
    var box = document.querySelector('[data-edit="' + key + '"]');
    if (!box) return;
    box.innerHTML = '';
    value.split(/\n+/).forEach(function (line) {
      if (!line.trim()) return;
      var p = document.createElement('p');
      p.textContent = line.trim();
      box.appendChild(p);
    });
    STATE.paraSig[key] = value;
  }

  // Пустая строка — пара удалила фото: возвращаем фото дизайна. true — фото сменилось
  function setImg(key, url) {
    if (url == null) return false;
    var changed = false;
    document.querySelectorAll('img[data-edit="' + key + '"]').forEach(function (el) {
      var next = url === '' ? el.getAttribute('data-def') : imageUrl(url);
      if (!next) return;
      var abs = next;
      try { abs = new URL(next, window.location.href).href; } catch (e) {}
      if (el.src !== abs) { el.src = next; changed = true; }
    });
    return changed;
  }

  // Строки списка: «одна строка — один пункт»
  function lines(value, max) {
    return value.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean).slice(0, max);
  }

  /* ─── Обложка: своё фото вместо кадра из видео ───────── */
  function applyCover(url) {
    if (url == null) return;
    setImg('coverPhoto', url);
    // Широкий кадр (компьютер) — только у своей картинки шаблона: своё фото пары
    // одно на все экраны (в srcset не кладём — у data:-адреса там запятые)
    var custom = url !== '' && !/\/invite\/family\/assets\/cover(-wide)?\.webp(\?|$)/.test(url);
    var wide = document.getElementById('coverWide');
    if (wide) wide.media = custom ? 'not all' : '(min-aspect-ratio: 1/1)';
  }

  /* ─── Имена ───────────────────────────────────────── */
  function applyNames(groom, bride) {
    groom = typeof groom === 'string' ? groom.trim() : '';
    bride = typeof bride === 'string' ? bride.trim() : '';
    if (groom) STATE.groom = groom;
    if (bride) STATE.bride = bride;
    setAll('[data-name="groom"]', STATE.groom);
    setAll('[data-name="bride"]', STATE.bride);
    document.title = STATE.bride + ' и ' + STATE.groom + ' — приглашение на свадьбу';
    fitNames();
  }

  // Длинное имя (строка не переносится) уменьшаем, чтобы влезло в карточку
  function fitNames() {
    var box = document.getElementById('heroNames');
    if (!box) return;
    box.style.removeProperty('--nfs');
    var avail = box.clientWidth;
    if (!avail) return;
    var fs = parseFloat(window.getComputedStyle(box).fontSize) || 34;
    var w = 0;
    box.querySelectorAll('.cover__name[data-name="bride"], .cover__pair').forEach(function (el) { w = Math.max(w, el.offsetWidth); });
    if (w > avail) box.style.setProperty('--nfs', Math.max(18, Math.floor(fs * avail / w * 0.97)) + 'px');
  }

  /* ─── Дата, календарь, таймер ─────────────────────── */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function plural(n, one, few, many) {
    var a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
    return many;
  }
  function timeStr() { return STATE.time.length === 4 ? '0' + STATE.time : STATE.time; }

  function applyDate(dateStr, tStr) {
    if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) STATE.date = dateStr.slice(0, 10);
    if (typeof tStr === 'string' && /^\d{1,2}:\d{2}/.test(tStr)) STATE.time = tStr.slice(0, 5);
    var p = STATE.date.split('-').map(Number), y = p[0], m = p[1], d = p[2];
    if (!y || !m || !d) return;
    var wd = WEEKDAYS[new Date(y, m - 1, d).getDay()];
    var t = timeStr();
    setAll('#heroDay', d + ' ' + MONTHS_GEN[m - 1] + ' ' + y);
    setAll('#heroWhen', wd + ', ' + t);
    setAll('#venueTime', t);
    setAll('#calWhen', cap(wd) + ', ' + d + ' ' + MONTHS_GEN[m - 1] + ', ' + t);
    var box = document.querySelector('.cover__date');
    if (box) box.setAttribute('aria-label', d + ' ' + MONTHS_GEN[m - 1] + ' ' + y + ', ' + wd + ', ' + t);
    buildCalendar(y, m, d);
    restartCountdown();
  }

  // Месяц свадьбы с понедельника; день свадьбы — в сердце
  function buildCalendar(y, m, d) {
    var grid = document.getElementById('calGrid');
    if (!grid) return;
    var sig = y + '-' + m + '-' + d;
    if (grid.getAttribute('data-sig') === sig) return;
    grid.setAttribute('data-sig', sig);
    var lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    var days = new Date(y, m, 0).getDate();
    var html = '';
    for (var i = 0; i < lead; i++) html += '<span class="is-off"></span>';
    for (var k = 1; k <= days; k++) html += k === d ? '<span class="is-day">' + k + '</span>' : '<span>' + k + '</span>';
    grid.innerHTML = html;
    setAll('#calMonth', MONTHS_NOM[m - 1] + ' ' + y);
  }

  var cdTimer = null;
  function restartCountdown() {
    if (cdTimer) clearInterval(cdTimer);
    var target = new Date(STATE.date + 'T' + timeStr() + ':00');
    if (isNaN(target.getTime())) target = new Date('2027-06-19T15:00:00');
    var els = {
      d: document.getElementById('cdD'), h: document.getElementById('cdH'),
      m: document.getElementById('cdM'), s: document.getElementById('cdS'),
      dl: document.getElementById('cdDl'), hl: document.getElementById('cdHl'),
      ml: document.getElementById('cdMl'), sl: document.getElementById('cdSl'),
      pct: document.getElementById('loadPct'), fill: document.getElementById('loadFill')
    };
    function put(el, v) { if (el && el.textContent !== v) el.textContent = v; }
    function tick() {
      var left = Math.max(0, Math.floor((target.getTime() - Date.now()) / 1000));
      var D = Math.floor(left / 86400), H = Math.floor(left % 86400 / 3600),
          M = Math.floor(left % 3600 / 60), S = left % 60;
      put(els.d, String(D)); put(els.h, pad(H)); put(els.m, pad(M)); put(els.s, pad(S));
      if (els.d) els.d.classList.toggle('is-long', D >= 1000);   // четыре цифры — мельче
      put(els.dl, plural(D, 'день', 'дня', 'дней'));
      put(els.hl, plural(H, 'час', 'часа', 'часов'));
      put(els.ml, plural(M, 'минута', 'минуты', 'минут'));
      put(els.sl, plural(S, 'секунда', 'секунды', 'секунд'));
      // «Загрузка праздника»: год до свадьбы — шкала от нуля до 100 %
      var pct = Math.round(Math.max(1, Math.min(100, (1 - left / (365 * 86400)) * 100)));
      put(els.pct, pct + '%');
      if (els.fill) els.fill.style.setProperty('--pct', pct + '%');
    }
    tick();
    cdTimer = setInterval(tick, 1000);
  }

  /* ─── Место и кнопка «Открыть карту» ──────────────── */
  var VENUE = { venue: '', address: '', link: '' };

  function applyVenue(d) {
    if (typeof d.venue === 'string') { VENUE.venue = d.venue.trim(); setAll('[data-edit="venue"]', VENUE.venue); }
    if (typeof d.venueAddress === 'string') { VENUE.address = d.venueAddress.trim(); setAll('[data-edit="venueAddress"]', VENUE.address); }
    if (typeof d.mapLink === 'string') VENUE.link = d.mapLink.trim();
    updateMapButton();
  }

  // Ссылка пары на место — точнее всего; иначе поиск в Яндекс Картах по адресу
  function updateMapButton() {
    var btn = document.getElementById('mapBtn');
    if (!btn) return;
    if (!VENUE.venue && !VENUE.address) {
      var n = document.querySelector('.lot [data-edit="venue"]'), a = document.querySelector('.lot [data-edit="venueAddress"]');
      VENUE.venue = n ? n.textContent.trim() : '';
      VENUE.address = a ? a.textContent.trim() : '';
    }
    var query = VENUE.address || VENUE.venue;
    var href = VENUE.link ? safeHref(VENUE.link) : (query ? 'https://yandex.ru/maps/?text=' + encodeURIComponent(query) : '#');
    btn.setAttribute('href', href);
    btn.hidden = href === '#';
  }

  /* Место/адрес становятся ссылкой, когда пара указала карту */
  function applyMapLink(url) {
    url = typeof url === 'string' ? url.trim() : '';
    if (!url) return;
    document.querySelectorAll('[data-edit="venue"], [data-edit="venueAddress"]').forEach(function (el) {
      el.__wcMapUrl = url;
      if (el.dataset.wcMapBound) return;
      el.dataset.wcMapBound = '1';
      el.style.cursor = 'pointer';
      el.style.textDecoration = 'underline dotted';
      el.style.textUnderlineOffset = '0.25em';
      el.setAttribute('role', 'link');
      el.setAttribute('tabindex', '0');
      el.title = 'Открыть на карте';
      var open = function () { window.open(safeHref(el.__wcMapUrl), '_blank', 'noopener'); };
      el.addEventListener('click', open);
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(); });
    });
  }

  /* ─── Герои, история, подсказки — списки ─────────── */
  // Черты характера через запятую → «плашки»; пустая строка убирает ряд
  function applyTraits(key, value) {
    if (typeof value !== 'string') return;
    var box = document.querySelector('[data-edit="' + key + '"]');
    if (!box) return;
    var list = value.split(/[,;\n]+/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 4);
    box.innerHTML = list.map(function (s) { return '<li>' + escapeHtml(s) + '</li>'; }).join('');
  }

  // Достижения: строки «2019 | Познакомились» (или «2019 — Познакомились», или без года)
  function applyMilestones(value) {
    if (typeof value !== 'string') return;
    var box = document.querySelector('[data-edit="milestones"]');
    if (!box) return;
    box.innerHTML = lines(value, 8).map(function (l, i) {
      var y = '', t = l;
      var parts = l.split(/\s*\|\s*/);
      if (parts.length > 1) { y = parts[0]; t = parts.slice(1).join(' | '); }
      else {
        var m = l.match(/^(\d{4}|\d{1,2}\.\d{1,2}(?:\.\d{2,4})?)\s*[—–-]\s*(.+)$/);
        if (m) { y = m[1]; t = m[2]; }
      }
      return '<li><span class="ach__ic"><img src="' + ACH_ICONS[i % ACH_ICONS.length] + '" alt="" width="64" height="64"></span>' +
        '<span class="ach__y">' + escapeHtml(y) + '</span><span class="ach__t">' + escapeHtml(t) + '</span>' +
        '<span class="ach__ok" aria-hidden="true"></span></li>';
    }).join('');
  }

  // Подсказки: одна строка — одна карточка
  function applyTips(value) {
    if (typeof value !== 'string') return;
    var box = document.querySelector('[data-edit="tips"]');
    if (!box) return;
    var shown = !!box.querySelector('.tip.in');
    box.innerHTML = lines(value, 6).map(function (l) {
      return '<li class="tip win rv' + (shown ? ' in' : '') + '"><span class="tip__ic" aria-hidden="true"></span><span class="tip__t">' + escapeHtml(l) + '</span></li>';
    }).join('');
    if (!shown) observeReveal(box);
  }

  /* ─── Программа: пункты и сердце на шкале ──────────── */
  function applySchedule(list) {
    if (!Array.isArray(list) || !list.length) return;
    var sig = JSON.stringify(list.map(function (it) { return it ? [it.time, it.title, it.icon, it.desc] : null; }));
    if (sig === STATE.scheduleSig) return;
    STATE.scheduleSig = sig;
    var tl = document.getElementById('tl');
    if (!tl) return;
    var shown = !!tl.querySelector('.tl__row.in');
    tl.querySelectorAll('.tl__row').forEach(function (n) { n.remove(); });
    var i = 0;
    list.forEach(function (it) {
      if (!it) return;
      var icon = it.icon || ICONS[i % ICONS.length];
      var iconHtml = isImageIcon(icon)
        ? '<img src="' + escapeHtml(imageUrl(icon)) + '" alt="" loading="lazy" decoding="async">'
        : '<span class="tl__ic--emoji" aria-hidden="true">' + escapeHtml(icon) + '</span>';
      var row = document.createElement('div');
      row.className = 'tl__row rv' + (shown ? ' in' : '');
      row.innerHTML = '<div class="tl__card win"><span class="tl__ic">' + iconHtml + '</span><div class="tl__body">' +
        '<p class="tl__time">' + escapeHtml(it.time || '') + '</p>' +
        '<p class="tl__title">' + escapeHtml(it.title || '') + '</p>' +
        (it.desc ? '<p class="tl__desc">' + escapeHtml(it.desc) + '</p>' : '') + '</div></div>';
      tl.appendChild(row);
      i++;
    });
    if (!shown) observeReveal(tl);
    layoutTrack();
  }

  // Шкала идёт от середины первого пункта до середины последнего; сердце
  // стоит там, где сейчас «линия чтения» (55 % высоты окна), — без анимации,
  // позиция за прокруткой
  var TRACK = { top: 0, bottom: 0 };
  function layoutTrack() {
    var tl = document.getElementById('tl');
    if (!tl) return;
    var rows = tl.querySelectorAll('.tl__row');
    if (!rows.length || !tl.offsetHeight) return;
    var first = rows[0], last = rows[rows.length - 1];
    TRACK.top = first.offsetTop + first.offsetHeight / 2;
    TRACK.bottom = last.offsetTop + last.offsetHeight / 2;
    tl.style.setProperty('--t0', TRACK.top.toFixed(1) + 'px');
    tl.style.setProperty('--b0', (tl.offsetHeight - TRACK.bottom).toFixed(1) + 'px');
    updateMarker();
  }

  function updateMarker() {
    var tl = document.getElementById('tl');
    var mark = document.getElementById('tlMark');
    if (!tl || !mark || TRACK.bottom <= TRACK.top) return;
    var y = window.innerHeight * 0.55 - tl.getBoundingClientRect().top;
    y = Math.max(TRACK.top, Math.min(TRACK.bottom, y));
    tl.style.setProperty('--my', (y - (mark.offsetHeight || 32) / 2).toFixed(1) + 'px');
    tl.style.setProperty('--fill', (y - TRACK.top).toFixed(1) + 'px');
  }

  var scrollQueued = false;
  function onScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(function () { scrollQueued = false; updateMarker(); });
  }

  /* ─── Дресс-код: платья и костюмы в цветах палитры ── */
  var NS = 'http://www.w3.org/2000/svg';
  function cleanColors(colors) {
    return Array.isArray(colors) ? colors.filter(function (c) { return typeof c === 'string' && /^#[0-9a-f]{3,8}$|^rgb/i.test(c.trim()); }).slice(0, 8) : [];
  }
  // Бабочка костюма: на светлом — тёмно-синяя, на тёмном — белая
  function bowColor(c) {
    var h = c.replace('#', '');
    if (h.length === 3) h = h.split('').map(function (x) { return x + x; }).join('');
    var n = parseInt(h.slice(0, 6), 16);
    if (isNaN(n)) return '#1c2440';
    var lum = 0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255);
    return lum > 110 ? '#1c2440' : '#ffffff';
  }
  function svgUse(cls, box, id) {
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', cls);
    svg.setAttribute('viewBox', box);
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(NS, 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }
  function rebuildRail(key, colors, kind) {
    var list = cleanColors(colors);
    var box = document.querySelector('[data-edit="' + key + '"]');
    if (!box || !list.length) return false;
    var sig = list.join(',');
    if (box.getAttribute('data-sig') === sig) return false;
    box.setAttribute('data-sig', sig);
    box.innerHTML = '';
    list.forEach(function (c) {
      var item = document.createElement('span');
      item.className = 'look';
      item.appendChild(svgUse('hg', '0 0 120 44', 'hanger'));
      var o = kind === 'gown' ? svgUse('gw', '0 0 200 300', 'gown') : svgUse('st', '0 0 257 308', 'suit');
      o.style.setProperty('--c', c.trim());
      if (kind !== 'gown') o.style.setProperty('--b', bowColor(c.trim()));
      item.appendChild(o);
      box.appendChild(item);
    });
    return true;
  }

  /* ─── Дресс-код: вкладки «Для неё / Для него» ─── */
  function showLooks(which, replay) {
    document.querySelectorAll('.ward__tab').forEach(function (b) {
      var on = b.getAttribute('data-look') === which;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.ward__panel').forEach(function (p) {
      var on = p.getAttribute('data-look') === which;
      var was = p.classList.contains('is-active');
      p.classList.toggle('is-active', on);
      p.setAttribute('aria-hidden', on ? 'false' : 'true');
      // открытая вкладка: наряды «выпрыгивают» заново
      if (on && !was && replay && !REDUCED) {
        var rail = p.querySelector('.rv-pop.in');
        if (rail) { rail.classList.remove('in'); void rail.offsetWidth; rail.classList.add('in'); }
      }
    });
  }

  function initLooks() {
    document.querySelectorAll('.ward__tab').forEach(function (b) {
      b.addEventListener('click', function () { showLooks(b.getAttribute('data-look'), true); });
    });
    // Вторая вкладка проявляется вместе с первой сама: обе в одной клетке сетки
    // (.ward__panels), появление при прокрутке видит их одновременно.
    // В редакторе подсвеченное (правимое) поле дресс-кода — сразу на экране:
    // скрытая вкладка (visibility) находится и подсвечивается редактором.
    // Наблюдатель только читает классы полей — сам их не меняет (иначе по кругу)
    if (EDITING && 'MutationObserver' in window) {
      var mo = new MutationObserver(function (list) {
        list.forEach(function (r) {
          if (!r.target.classList || !r.target.classList.contains('wc-editor-flash')) return;
          var panel = r.target.closest('.ward__panel');
          if (panel) showLooks(panel.getAttribute('data-look'));
        });
      });
      document.querySelectorAll('.ward__panel [data-edit]').forEach(function (el) {
        mo.observe(el, { attributes: true, attributeFilter: ['class'] });
      });
    }
  }

  /* ─── Кнопка «Принять приглашение» — к анкете ──────── */
  function syncAccept() {
    var btn = document.getElementById('acceptBtn');
    var rsvp = document.getElementById('rsvp');
    if (btn) btn.hidden = !rsvp || rsvp.classList.contains('wc-section-hidden');
  }
  function initAccept() {
    var btn = document.getElementById('acceptBtn');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      var rsvp = document.getElementById('rsvp');
      if (!rsvp) return;
      e.preventDefault();
      // только своё окно: scrollIntoView прокрутил бы и страницу редактора
      var top = rsvp.getBoundingClientRect().top + (window.pageYOffset || 0) - 12;
      window.scrollTo({ top: Math.max(0, top), behavior: REDUCED ? 'auto' : 'smooth' });
    });
  }

  /* ─── Анкета ──────────────────────────────────────── */
  function bindFormOption(label) {
    if (!label || label.dataset.bound) return;
    label.dataset.bound = '1';
    var input = label.querySelector('input');
    var indicator = label.querySelector('.custom-radio, .custom-check');
    if (!input || !indicator) return;
    input.addEventListener('change', function () {
      if (input.type === 'radio') {
        document.querySelectorAll('input[name="' + input.name + '"]').forEach(function (r) {
          var opt = r.closest('.form-option');
          var ind = opt && opt.querySelector('.custom-radio');
          if (ind) ind.classList.remove('checked');
        });
      }
      indicator.classList.toggle('checked', input.checked);
    });
  }
  function bindFormOptions() { document.querySelectorAll('.form-option').forEach(bindFormOption); }

  function rebuildDrinks(drinks) {
    var box = document.querySelector('[data-edit="drinks"]');
    if (!box || !Array.isArray(drinks) || !drinks.length) return;
    box.querySelectorAll('.form-option').forEach(function (o) { o.remove(); });
    drinks.forEach(function (d) {
      if (!d || !d.label) return;
      var lab = document.createElement('label');
      lab.className = 'form-option';
      lab.innerHTML =
        '<span class="custom-check"></span>' +
        '<input type="checkbox" name="drink" value="' + escapeHtml(d.value || d.label) + '">' +
        escapeHtml(d.label);
      box.appendChild(lab);
      bindFormOption(lab);
    });
  }

  function initRsvp() {
    var form = document.getElementById('rsvpForm');
    if (!form) return;
    var btn = form.querySelector('button[type="submit"]');
    var errEl = document.getElementById('rsvpError');
    var thanks = document.getElementById('rsvpThanks');
    function fail(msg) { if (errEl) errEl.textContent = msg; if (btn) btn.disabled = false; }
    function done() { form.hidden = true; if (thanks) thanks.hidden = false; }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (errEl) errEl.textContent = '';
      var nameEl = form.querySelector('[name="guestName"]');
      var guestName = nameEl ? nameEl.value.trim() : '';
      var attendEl = form.querySelector('input[name="attend"]:checked');
      var drinks = [];
      form.querySelectorAll('input[name="drink"]:checked').forEach(function (c) { drinks.push(c.value); });
      // Без адреса сайта (демо, превью редактора) анкета никуда не уходит
      if (!STATE.slug) { done(); return; }
      if (!guestName) { fail('Пожалуйста, укажите ваше имя'); if (nameEl) nameEl.focus(); return; }
      if (!attendEl) { fail('Отметьте, пожалуйста, получится ли у вас прийти'); return; }
      if (btn) btn.disabled = true;
      var body = Object.assign(
        {
          guestName: guestName,
          attending: attendEl.value === 'yes',
          drinkChoice: drinks.join(','),
          wishes: '',
          guestToken: STATE.guestToken || '',
          guestsCount: window.WCRsvpCount ? window.WCRsvpCount.get(form) : 1
        },
        // «Пока не знаю», дети и доп. вопросы — общий модуль ../assets/rsvp-count.js
        window.WCRsvp ? window.WCRsvp.payload(form) : {}
      );
      fetch((STATE.apiBase || '') + '/api/rsvp/' + encodeURIComponent(STATE.slug), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (res) {
        if (res.ok) { done(); return; }
        return res.json().catch(function () { return {}; }).then(function (j) {
          fail((j && j.error) || 'Не получилось отправить ответ. Попробуйте ещё раз');
        });
      }).catch(function () {
        fail('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз');
      });
    });
  }

  /* ─── Появление при прокрутке ────────────────────── */
  var io = null;
  var REVEAL = '.rv:not(.in), .rv-soft:not(.in), .rv-pop:not(.in)';
  function initReveal() {
    if (REDUCED || !('IntersectionObserver' in window)) {
      document.querySelectorAll('.rv, .rv-soft, .rv-pop').forEach(function (el) { el.classList.add('in'); });
      return;
    }
    io = new IntersectionObserver(function (entries) {
      var i = 0;
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.setProperty('--d', Math.min(i++, 5) * 110 + 'ms');
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { threshold: 0, rootMargin: '0px 0px 10% 0px' });
    observeReveal(document);
  }
  function observeReveal(scope) {
    (scope || document).querySelectorAll(REVEAL).forEach(function (el) {
      if (io) io.observe(el); else el.classList.add('in');
    });
  }

  /* ─── Обложка ─────────────────────────────────────────
     Карточка с именами всплывает после ролика (hero-go). В редакторе, без
     анимации в тарифе и при «меньше движения» — сразу (классы из <head>). */
  function startHero() { fitNames(); ROOT.classList.add('hero-go'); }

  // Обложка заново: карточка уходит и всплывает (редактор, общий конверт)
  function replayHero(done) {
    ROOT.classList.add('no-anim');
    ROOT.classList.remove('hero-go');
    void ROOT.offsetWidth;                       // в начальное положение без обратного хода
    ROOT.classList.remove('no-anim');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        ROOT.classList.add('hero-go');
        if (done) setTimeout(done, 1300);
      });
    });
  }

  // Шрифты и фото обложки готовы (не дольше 2 с — дальше не ждём)
  function coverReady() {
    var waits = [];
    if (document.fonts && document.fonts.ready) waits.push(document.fonts.ready);
    var photo = document.querySelector('.cover__img');
    if (photo && !(photo.complete && photo.naturalWidth)) {
      waits.push(photo.decode ? photo.decode().catch(function () {}) : new Promise(function (res) {
        photo.addEventListener('load', res, { once: true });
        photo.addEventListener('error', res, { once: true });
      }));
    }
    return Promise.race([
      Promise.all(waits).catch(function () {}),
      new Promise(function (res) { setTimeout(res, 2000); })
    ]);
  }

  /* ─── Видео-заставка ───────────────────────────────── */
  var INTRO = { el: null, video: null, own: false, run: 0, finish: null, timers: [] };

  function clearIntroTimers() {
    INTRO.timers.forEach(function (t) { clearTimeout(t); });
    INTRO.timers = [];
  }

  // Ролик по форме экрана (как в <head> и у <source> обложки): стоя —
  // портретный, широкий экран — 16:9
  function introKind() { return window.innerWidth >= window.innerHeight ? 'wide' : 'portrait'; }

  // Первый кадр ролика — без загрузки самого видео (редактор, раздел «Заставка»)
  function setPoster() {
    var v = INTRO.video;
    var p = A + 'start-' + introKind() + '.webp';
    if (v && v.getAttribute('poster') !== p) v.setAttribute('poster', p);
  }

  function pickSources() {
    var v = INTRO.video;
    if (!v) return;
    var kind = introKind();
    setPoster();
    v.preload = 'auto';
    // уже грузится нужный (скрипт в разметке ставит его до картинок)
    if (v.getAttribute('data-kind') === kind && v.getAttribute('src')) return;
    v.setAttribute('data-kind', kind);
    v.src = A + 'intro-' + kind + '.mp4';
  }

  // Ролик больше не нужен — освобождаем память (кнопка повтора загрузит заново)
  function unloadVideo() {
    var v = INTRO.video;
    if (!v || !v.getAttribute('src')) return;
    try { v.pause(); } catch (e) {}
    v.removeAttribute('src');
    v.removeAttribute('data-kind');
    try { v.load(); } catch (e) {}
  }

  // Своей заставки нет совсем (общий конверт, тариф без анимации, нет mp4)
  function removeIntro() {
    unloadVideo();
    if (INTRO.el && INTRO.el.parentNode) INTRO.el.parentNode.removeChild(INTRO.el);
    INTRO.el = null; INTRO.video = null;
    ROOT.classList.remove('fm-intro-on');
  }

  /* Проиграть ролик слоем на обложке. show(on) — показать / спрятать слой
     (у гостя — класс fm-intro-on, в редакторе — WCIntroPreview.show).
     Слой выше карточки с именами: она всплывает в конце, проступая сквозь
     растворяющийся последний кадр. */
  function runIntro(show, done) {
    var el = INTRO.el, v = INTRO.video;
    if (!el || !v) { if (done) done(); return; }
    var run = ++INTRO.run;
    clearIntroTimers();
    var started = false, finished = false;
    function finish() {
      if (finished || run !== INTRO.run) return;
      finished = true;
      clearIntroTimers();
      INTRO.finish = null;
      v.removeEventListener('ended', finish);
      v.removeEventListener('error', finish);
      // последний кадр ролика = фото обложки: слой растворяется, карточка всплывает
      // (при «меньше движения» — просто стоит: no-anim из <head> остаётся)
      if (EDITING) replayHero(); else startHero();
      el.classList.add('is-out');
      INTRO.timers.push(setTimeout(function () {
        show(false);
        el.classList.remove('is-out');
        unloadVideo();
        showReplay();
        if (done) done();
      }, 800));
    }
    INTRO.finish = finish;

    pickSources();
    el.classList.remove('is-out');
    if (EDITING) ROOT.classList.add('no-anim');
    ROOT.classList.remove('hero-go');
    show(true);
    hideReplay();
    v.addEventListener('ended', finish);
    v.addEventListener('error', finish);
    v.addEventListener('playing', function () { started = true; }, { once: true });
    try { v.currentTime = 0; } catch (e) {}
    v.muted = true;
    var p;
    try { p = v.play(); } catch (e) { finish(); return; }
    // Не запустился сам (энергосбережение, политика браузера) — сразу обложка
    if (p && typeof p.catch === 'function') p.catch(function () { finish(); });
    // Сеть не отдала ролик за 7 с или он завис — не держим гостя
    INTRO.timers.push(setTimeout(function () { if (!started) finish(); }, 7000));
    INTRO.timers.push(setTimeout(finish, 16000));
  }

  function guestShow(on) { ROOT.classList.toggle('fm-intro-on', !!on); }

  // Кнопка «ещё раз» в углу обложки (у гостя, когда своя заставка есть)
  function showReplay() {
    var b = document.getElementById('fmReplay');
    if (b && INTRO.own && !EDITING) b.hidden = false;
  }
  function hideReplay() {
    var b = document.getElementById('fmReplay');
    if (b) b.hidden = true;
  }
  function initReplay() {
    var b = document.getElementById('fmReplay');
    if (!b) return;
    b.addEventListener('click', function () {
      if (!INTRO.own || INTRO.finish) return;
      // к обложке, если гость уже пролистал
      if ((window.pageYOffset || 0) > 4) window.scrollTo(0, 0);
      runIntro(guestShow);
    });
  }

  // Редактор: раздел «Заставка» выбран — на обложке первый кадр ролика
  function peekIntro() { setPoster(); }

  function initHero() {
    INTRO.el = document.getElementById('fmIntro');
    INTRO.video = document.getElementById('fmVideo');
    var swapped = !!(window.WCIntroChoice && window.WCIntroChoice.swapped);
    var v = INTRO.video;
    var playable = !!(v && v.canPlayType && v.canPlayType('video/mp4'));
    INTRO.own = !!(INTRO.el && playable && !swapped && !NO_INTRO);
    if (!INTRO.own) removeIntro();

    if (EDITING) {
      ROOT.classList.add('no-anim');
      startHero();
      var ip = window.WCIntroPreview;
      if (REDUCED || !ip || !ip.on) { removeIntro(); return; }
      // Общий конверт вместо своей заставки (../assets/intro-choice.js): кнопку
      // ставит он, а после его показа обложка собирается заново (WCHero.replay)
      if (swapped) { window.WCHero = { replay: replayHero }; return; }
      if (INTRO.own) {
        ip.layer(INTRO.el);
        ip.onPeek = peekIntro;
        ip.button(function (done) { runIntro(ip.show, done); });
      } else ip.button(replayHero);
      return;
    }
    if (NO_INTRO) { ROOT.classList.add('no-anim'); startHero(); return; }
    if (INTRO.own && !REDUCED) { runIntro(guestShow); return; }
    if (INTRO.own) { unloadVideo(); ROOT.classList.remove('fm-intro-on'); showReplay(); }
    if (REDUCED) { ROOT.classList.add('no-anim'); startHero(); return; }
    // Конверт закрывает страницу — карточка всплывает, когда он откроется
    if (window.WCEnvelope && window.WCEnvelope.active) {
      window.addEventListener('wc:envelope-open', function () {
        coverReady().then(function () { requestAnimationFrame(function () { requestAnimationFrame(startHero); }); });
      }, { once: true });
      return;
    }
    coverReady().then(function () { requestAnimationFrame(function () { requestAnimationFrame(startHero); }); });
  }

  // sections.js: раздел «Заставка» выключен (или тариф без анимации) — ролик
  // обрывается, сразу обложка. С общим конвертом WCEnvelope — его, не трогаем
  if (!(window.WCIntroChoice && window.WCIntroChoice.swapped)) window.WCEnvelope = {
    setEnabled: function (on) {
      if (on || EDITING) return;
      if (INTRO.finish) INTRO.finish();
      INTRO.own = false;
      hideReplay();
    }
  };

  /* ─── Применение данных ───────────────────────────── */
  function applyData(d) {
    if (window.WCSections) WCSections.apply(d);
    if (!d) return;
    if (typeof d.apiBase === 'string') STATE.apiBase = d.apiBase;
    if (typeof d.slug === 'string' && d.slug) STATE.slug = d.slug;
    if (typeof d.guestToken === 'string' && d.guestToken) STATE.guestToken = d.guestToken;
    if (typeof d.guestName === 'string' && d.guestName) {
      STATE.guestName = d.guestName;
      var gn = document.querySelector('#rsvpForm [name="guestName"]');
      if (gn && !gn.value) gn.value = d.guestName;
    }

    applyMapLink(d.mapLink);
    // Карта места (Яндекс) по адресу — общий модуль ../assets/venue-map.js
    if (window.WCMap) window.WCMap.set({ address: d.venueAddress, venue: d.venue, mapLink: d.mapLink, point: d.mapPoint, show: d.enabledSections && typeof d.enabledSections.map === 'boolean' ? d.enabledSections.map : d.showMap !== false });
    if (window.WCMusic) window.WCMusic.set(imageUrl(d.musicUrl));

    applyNames(d.groomName, d.brideName);
    applyDate(d.weddingDate, d.weddingTime);

    setOptText('heroTitle', d.heroTitle);
    setOptText('greetMeta', d.greetMeta);
    setOptText('greetingTitle', d.greetingTitle);
    setParagraphs('inviteText', d.inviteText);
    setOptText('acceptButton', d.acceptButton);
    setOptText('calendarTitle', d.calendarTitle);

    setRichText('coupleTitle', d.coupleTitle);
    setOptText('brideStatus', d.brideStatus);
    setOptText('groomStatus', d.groomStatus);
    applyTraits('brideTraits', d.brideTraits);
    applyTraits('groomTraits', d.groomTraits);
    setOptText('brideGoal', d.brideGoal);
    setOptText('groomGoal', d.groomGoal);
    setRichText('brideSkill', d.brideSkill);
    setRichText('groomSkill', d.groomSkill);
    setRichText('relationLabel', d.relationLabel);

    setOptText('storyTitle', d.storyTitle);
    setOptText('beforeLabel', d.beforeLabel);
    setOptText('afterLabel', d.afterLabel);
    setParagraphs('storyText', d.storyText);
    setOptText('milestonesTitle', d.milestonesTitle);
    applyMilestones(d.milestones);

    setRichText('venueTitle', d.venueTitle);
    applyVenue(d);
    setRichText('mapButton', d.mapButton);

    setRichText('programTitle', d.programTitle);
    setRichText('dressTitle', d.dressTitle);
    setParagraphs('dressText', d.dressText);
    setRichText('wishTitle', d.wishTitle);
    setParagraphs('story', d.story);
    setOptText('tipsTitle', d.tipsTitle);
    applyTips(d.tips);

    setRichText('surveyTitle', d.surveyTitle);
    setOptText('surveyText', d.surveyText);
    setOptText('closingTitle', d.closingTitle);
    setOptText('countdownTitle', d.countdownTitle);
    setRichText('loadingText', d.loadingText);

    applyCover(d.coverPhoto);
    ['greetPhoto', 'bridePhoto', 'groomPhoto', 'storyPhoto1', 'storyPhoto2', 'closingPhoto']
      .forEach(function (k) { setImg(k, d[k]); });
    if (window.WCPhotoFrame) window.WCPhotoFrame.apply(d.photoFrames);   // кадрирование фото в рамках

    // Дресс-код: в редакторе правку сразу видно — открываем её вкладку
    // (первые данные после загрузки вкладку не переключают)
    var looksReady = STATE.looksSeen, showTab = '';
    if (rebuildRail('palette', d.dressCodeColors, 'gown')) showTab = 'women';
    if (rebuildRail('menColors', d.menColors, 'suit')) showTab = 'men';
    if (d.dressCodeColors != null || d.menColors != null) STATE.looksSeen = true;
    if (EDITING && looksReady && showTab) showLooks(showTab);

    applySchedule(d.schedule);
    rebuildDrinks(d.drinks);
    syncAccept();
    fitNames();
    layoutTrack();
  }

  function dataFromUrl() {
    var d = {};
    if (Q.get('apiBase')) d.apiBase = Q.get('apiBase');
    if (Q.get('slug')) d.slug = Q.get('slug');
    if (Q.get('groom') != null) d.groomName = Q.get('groom');
    if (Q.get('bride') != null) d.brideName = Q.get('bride');
    if (Q.get('date')) d.weddingDate = Q.get('date');
    if (Q.get('time')) d.weddingTime = Q.get('time');
    return d;
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin || e.source !== window.parent) return;
    var msg = e.data;
    if (msg && msg.type === 'wc:data' && msg.payload) applyData(msg.payload);
  });

  function init() {
    document.querySelectorAll('img[data-edit]').forEach(function (img) {
      img.setAttribute('data-def', img.getAttribute('src') || '');
    });
    initReveal();
    applySchedule(DEFAULT_SCHEDULE);
    rebuildRail('palette', DEFAULT_WOMEN, 'gown');
    rebuildRail('menColors', DEFAULT_MEN, 'suit');
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { layoutTrack(); fitNames(); }, { passive: true });
    window.addEventListener('load', function () { layoutTrack(); fitNames(); });
    if ('ResizeObserver' in window) {
      var tl = document.getElementById('tl');
      if (tl) new ResizeObserver(function () { layoutTrack(); }).observe(tl);
    }
    bindFormOptions();
    initLooks();
    initAccept();
    initRsvp();
    initReplay();
    applyDate();
    updateMapButton();
    applyData(dataFromUrl());
    initHero();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitNames(); layoutTrack(); });
    try {
      if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'wc:ready' }, window.location.origin);
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
