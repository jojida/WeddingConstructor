/* ============================================================
   SCRIPT.JS — свадебное приглашение «Новый уровень»
   Подстановка данных конструктора без изменения дизайна:
   URL-параметры (страница гостя) + postMessage('wc:data') (живое превью).
   Ключи данных == data-edit в index.html == id полей в constants.ts.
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
    date: '2027-06-19', time: '12:00',
    groom: 'Максим', bride: 'Алиса',
    hashtag: null,          // своя строка пары; null — собирается из имён и года
    scheduleSig: '',
    looksSeen: false,       // данные дресс-кода уже приходили (дальше правки переключают вкладку)
    paraSig: {}
  };

  var ICONS = ['assets/ic-rings.webp', 'assets/ic-cake.webp', 'assets/ic-camera.webp', 'assets/ic-glasses.webp', 'assets/ic-bouquet.webp'];
  var DEFAULT_SCHEDULE = [
    { time: '12:00', title: 'Торжественная регистрация', icon: 'assets/ic-rings.webp' },
    { time: '14:00', title: 'Фуршет', icon: 'assets/ic-cake.webp' },
    { time: '15:00', title: 'Фотосессия', icon: 'assets/ic-camera.webp' },
    { time: '18:00', title: 'Праздничный банкет', icon: 'assets/ic-glasses.webp' },
    { time: '23:00', title: 'Окончание праздничного дня', icon: 'assets/ic-bouquet.webp' }
  ];
  // Костюмы дресс-кода по умолчанию (как в constants.ts: menColors)
  var DEFAULT_MEN = ['#efe2cc', '#9cc3f5', '#ffffff', '#2d3e6b'];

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
    document.querySelectorAll(selector).forEach(function (el) { el.textContent = text; });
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

  function unitOf(el) {
    return ((el || document.getElementById('invite') || document.body).clientWidth || 0) / 1366;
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
    applyHashtag();
  }

  // Длинные имена уменьшаем: строка (со сдвигом второй строки и хвостом
  // росчерка .32em) не шире room единиц макета
  function fitBox(box, base, room) {
    if (!box) return;
    var u = unitOf(box.closest('section'));
    if (!u) return;
    box.style.setProperty('--nfs', base);
    var k = 1;
    box.querySelectorAll('.cover__line').forEach(function (line) {
      var w = line.offsetWidth / u + 0.32 * base;
      if (w > room) k = Math.min(k, room / w);
    });
    if (k < 1) box.style.setProperty('--nfs', (base * k).toFixed(1));
  }
  function fitNames() {
    fitBox(document.getElementById('heroNames'), 140, 1040);
    fitBox(document.getElementById('finNames'), 120, 1000);
  }

  /* ─── Дата бусинами, время, таймер ─────────────────── */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function plural(n, one, few, many) {
    var a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
    return many;
  }

  function beads(el, text) {
    if (!el) return;
    var html = '';
    text.split('').forEach(function (ch) {
      html += ch === '.' ? '<i class="dot">.</i>' : '<i>' + escapeHtml(ch) + '</i>';
    });
    if (el.innerHTML !== html) el.innerHTML = html;
  }

  function applyDate(dateStr, timeStr) {
    if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) STATE.date = dateStr.slice(0, 10);
    if (typeof timeStr === 'string' && /^\d{1,2}:\d{2}/.test(timeStr)) STATE.time = timeStr.slice(0, 5);
    var p = STATE.date.split('-').map(Number), y = p[0], m = p[1], d = p[2];
    if (!y || !m || !d) return;
    beads(document.getElementById('beadsDM'), pad(d) + '.' + pad(m));
    beads(document.getElementById('beadsY'), String(y));
    var box = document.getElementById('dateBeads');
    if (box) box.setAttribute('aria-label', pad(d) + '.' + pad(m) + '.' + y);
    var t = document.getElementById('venueTime');
    if (t) t.textContent = STATE.time.length === 4 ? '0' + STATE.time : STATE.time;
    restartCountdown();
    applyHashtag();
  }

  var cdTimer = null;
  function restartCountdown() {
    if (cdTimer) clearInterval(cdTimer);
    var t = STATE.time.length === 4 ? '0' + STATE.time : STATE.time;
    var target = new Date(STATE.date + 'T' + t + ':00');
    if (isNaN(target.getTime())) target = new Date('2027-06-19T12:00:00');
    var els = {
      d: document.getElementById('cdD'), h: document.getElementById('cdH'),
      m: document.getElementById('cdM'), s: document.getElementById('cdS'),
      dl: document.getElementById('cdDl'), hl: document.getElementById('cdHl'),
      ml: document.getElementById('cdMl'), sl: document.getElementById('cdSl')
    };
    function put(el, v) { if (el && el.textContent !== v) el.textContent = v; }
    function tick() {
      var left = Math.max(0, Math.floor((target.getTime() - Date.now()) / 1000));
      var D = Math.floor(left / 86400), H = Math.floor(left % 86400 / 3600),
          M = Math.floor(left % 3600 / 60), S = left % 60;
      put(els.d, String(D)); put(els.h, pad(H)); put(els.m, pad(M)); put(els.s, pad(S));
      put(els.dl, plural(D, 'день', 'дня', 'дней'));
      put(els.hl, plural(H, 'час', 'часа', 'часов'));
      put(els.ml, plural(M, 'минута', 'минуты', 'минут'));
      put(els.sl, plural(S, 'секунда', 'секунды', 'секунд'));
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
      var n = document.querySelector('.place [data-edit="venue"]'), a = document.querySelector('.place [data-edit="venueAddress"]');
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

  /* ─── Карточки невесты и жениха ───────────────────── */
  // Черты характера через запятую → «плашки»; пустая строка убирает ряд
  function applyTraits(key, value) {
    if (typeof value !== 'string') return;
    var box = document.querySelector('[data-edit="' + key + '"]');
    if (!box) return;
    var list = value.split(/[,;\n]+/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 4);
    box.innerHTML = list.map(function (s) { return '<span>' + escapeHtml(s) + '</span>'; }).join('');
  }
  // Полоска характеристики: «100%», «95», «9 из 10» → ширина
  function applyMeter(key) {
    var src = document.querySelector('[data-edit="' + key + '"]');
    var bar = document.querySelector('[data-meter="' + key + '"]');
    if (!src || !bar) return;
    var t = src.textContent.trim();
    var m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:из|\/)\s*(\d+(?:[.,]\d+)?)/);
    var v = m ? parseFloat(m[1].replace(',', '.')) / parseFloat(m[2].replace(',', '.')) * 100
      : parseFloat((t.match(/\d+(?:[.,]\d+)?/) || ['100'])[0].replace(',', '.'));
    if (!isFinite(v)) v = 100;
    bar.parentNode.hidden = !t;
    bar.style.setProperty('--v', Math.max(4, Math.min(100, v)) + '%');
  }
  function initCards() {
    document.querySelectorAll('.card__icon').forEach(function (b) {
      b.addEventListener('click', function () { b.classList.toggle('on'); });
    });
    document.querySelectorAll('.card__save').forEach(function (b) {
      var label = b.textContent;
      b.addEventListener('click', function () {
        b.classList.add('saved');
        b.textContent = 'Сохранено ♥';
        clearTimeout(b.__t);
        b.__t = setTimeout(function () { b.classList.remove('saved'); b.textContent = label; }, 2200);
      });
    });
  }

  // Подсказки для гостей: каждая строка — карточка с номером, до шести; пусто — без списка
  function applyTips(value) {
    if (typeof value !== 'string') return;
    var box = document.querySelector('[data-edit="tips"]');
    if (!box || box.getAttribute('data-sig') === value) return;
    box.setAttribute('data-sig', value);
    var shown = !!box.querySelector('.tip.in');
    var list = value.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 6);
    box.innerHTML = list.map(function (t, i) {
      return '<li class="tip rv' + (shown ? ' in' : '') + '"><span class="tip__n" aria-hidden="true">' + (i + 1) + '</span><span class="tip__t">' + escapeHtml(t) + '</span></li>';
    }).join('');
    observeReveal(box);
  }

  // Бегущая строка: текст повторяется, пока не заполнит две ширины окна
  function applyTicker(value) {
    var track = document.getElementById('ticker');
    if (!track) return;
    var text = typeof value === 'string' ? value.trim() : (track.getAttribute('data-text') || track.textContent.trim());
    if (track.getAttribute('data-text') === text && track.children.length > 1) return;
    track.setAttribute('data-text', text);
    track.innerHTML = '';
    if (!text) { track.innerHTML = '<span data-edit="ticker"></span>'; return; }
    for (var i = 0; i < 8; i++) {
      var s = document.createElement('span');
      s.textContent = text;
      if (i === 0) s.setAttribute('data-edit', 'ticker');
      track.appendChild(s);
    }
  }

  /* ─── Шуточный прайс и хештег ─────────────────────── */
  // Строки «Крикнуть «Горько!» | 10 000 руб» (или через тире)
  function applyPrice(value) {
    if (typeof value !== 'string') return;
    var box = document.querySelector('[data-edit="priceList"]');
    if (!box) return;
    var rows = value.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
      var m = l.split(/\s*\|\s*|\s+[—–-]\s+/);
      return m.length > 1 ? [m.slice(0, -1).join(' — '), m[m.length - 1]] : [l, ''];
    });
    box.innerHTML = rows.map(function (r) {
      return '<li><span class="price__item">' + escapeHtml(r[0]) + '</span>' + (r[1] ? '<span class="price__cost">' + escapeHtml(r[1]) + '</span>' : '') + '</li>';
    }).join('');
  }

  function tagPart(s) {
    var map = { 'ё': 'е', 'й': 'й' };
    return s.replace(/[^a-zа-яё0-9]/gi, '').replace(/[ёй]/gi, function (c) { return map[c.toLowerCase()] || c; });
  }
  function applyHashtag() {
    var el = document.getElementById('hashtag');
    if (!el) return;
    var t;
    if (typeof STATE.hashtag === 'string') {
      t = STATE.hashtag.trim();
      if (t && t.charAt(0) !== '#') t = '#' + t;
    } else {
      t = '#' + tagPart(STATE.bride) + tagPart(STATE.groom) + STATE.date.slice(0, 4);
    }
    el.textContent = t;
  }

  /* ─── Волны-разделители: выше линии — цвет предыдущей видимой полосы ── */
  function syncWaves() {
    document.querySelectorAll('.wave').forEach(function (w) {
      var host = w.closest('[data-bottom]');
      var prev = host ? host.previousElementSibling : null;
      while (prev && (prev.classList.contains('wc-section-hidden') || !prev.offsetHeight || !prev.hasAttribute('data-bottom'))) {
        prev = prev.previousElementSibling;
      }
      if (prev) w.style.setProperty('--above', prev.getAttribute('data-bottom'));
    });
  }

  /* ─── Программа: пункты, пунктир между ними, сердце едет по нему ── */
  function applySchedule(list) {
    if (!Array.isArray(list) || !list.length) return;
    var sig = JSON.stringify(list.map(function (it) { return it ? [it.time, it.title, it.icon] : null; }));
    if (sig === STATE.scheduleSig) return;
    STATE.scheduleSig = sig;
    var prog = document.getElementById('prog');
    if (!prog) return;
    var shown = !!prog.querySelector('.prog__row.in');
    prog.querySelectorAll('.prog__row').forEach(function (n) { n.remove(); });
    var i = 0;
    list.forEach(function (it) {
      if (!it) return;
      var icon = it.icon || ICONS[i % ICONS.length];
      var iconHtml = isImageIcon(icon)
        ? '<img class="prog__icon" src="' + escapeHtml(imageUrl(icon)) + '" alt="" loading="lazy" decoding="async">'
        : '<span class="prog__icon prog__icon--emoji" aria-hidden="true">' + escapeHtml(icon) + '</span>';
      var text = '<div class="prog__text"><p class="prog__time">' + escapeHtml(it.time || '') + '</p>' +
        '<p class="prog__title">' + escapeHtml(it.title || '') + '</p></div>';
      // чётные пункты — время слева, рисунок справа; нечётные — наоборот
      var left = i % 2 ? '<div class="prog__half prog__half--l prog__half--icon">' + iconHtml + '</div>' : '<div class="prog__half prog__half--l">' + text + '</div>';
      var right = i % 2 ? '<div class="prog__half prog__half--r">' + text + '</div>' : '<div class="prog__half prog__half--r prog__half--icon">' + iconHtml + '</div>';
      var row = document.createElement('div');
      row.className = 'prog__row rv' + (shown ? ' in' : '');
      row.innerHTML = left + right;
      prog.appendChild(row);
      i++;
    });
    if (!shown) observeReveal(prog);
    prog.querySelectorAll('img.prog__icon').forEach(function (img) {
      if (!img.complete) img.addEventListener('load', layoutTrack, { once: true });
    });
    layoutTrack();
  }

  // Пунктир проходит посередине между текстом и рисунком каждого пункта,
  // между пунктами — плавно (косинусом), без петель: x — функция от y
  var TRACK = { len: 0, y0: 0, y1: 0, u: 1 };
  function layoutTrack() {
    var prog = document.getElementById('prog');
    var svg = document.getElementById('progSvg');
    var path = document.getElementById('progPath');
    if (!prog || !svg || !path) return;
    var rows = prog.querySelectorAll('.prog__row');
    var W = prog.clientWidth, H = prog.offsetHeight;
    if (!rows.length || !W || !H) return;
    var u = W / 1366;
    var pr = prog.getBoundingClientRect();
    var anchors = [];
    rows.forEach(function (row) {
      var l = row.querySelector('.prog__half--l > *'), r = row.querySelector('.prog__half--r > *');
      if (!l || !r) return;
      var lr = l.getBoundingClientRect(), rr = r.getBoundingClientRect();
      var x = ((lr.right + rr.left) / 2) - pr.left;
      x = Math.max(560 * u, Math.min(806 * u, x));
      anchors.push([row.offsetTop + row.offsetHeight / 2, x]);
    });
    if (!anchors.length) return;
    var y0 = 60 * u;
    var last = rows[rows.length - 1];
    var y1 = last.offsetTop + last.offsetHeight + 120 * u;
    var pts = [[anchors[0][1], y0]].concat(anchors.map(function (a) { return [a[1], a[0]]; }));
    pts.push([683 * u, y1]);
    var d = 'M ' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var k = 1; k < pts.length; k++) {
      var a = pts[k - 1], b = pts[k];
      for (var s = 1; s <= 24; s++) {
        var t = s / 24, e = (1 - Math.cos(Math.PI * t)) / 2;
        d += ' L ' + (a[0] + (b[0] - a[0]) * e).toFixed(1) + ' ' + (a[1] + (b[1] - a[1]) * t).toFixed(1);
      }
    }
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    path.setAttribute('d', d);
    TRACK.u = u;
    try { TRACK.len = path.getTotalLength(); } catch (e) { TRACK.len = 0; }
    TRACK.y0 = y0; TRACK.y1 = y1;
    var heart = document.getElementById('progHeart');
    if (heart) { heart.setAttribute('width', (96 * u).toFixed(1)); heart.setAttribute('height', (86 * u).toFixed(1)); }
    updateHeart();
  }

  function updateHeart() {
    var prog = document.getElementById('prog');
    var path = document.getElementById('progPath');
    var heart = document.getElementById('progHeart');
    if (!prog || !path || !heart || !TRACK.len) return;
    var top = prog.getBoundingClientRect().top;
    var span = TRACK.y1 - TRACK.y0;
    var p = span > 0 ? (window.innerHeight * 0.55 - (top + TRACK.y0)) / span : 0;
    p = Math.max(0, Math.min(1, p));
    var pt;
    try { pt = path.getPointAtLength(p * TRACK.len); } catch (e) { return; }
    heart.setAttribute('x', (pt.x - 48 * TRACK.u).toFixed(1));
    heart.setAttribute('y', (pt.y - 43 * TRACK.u).toFixed(1));
  }

  var scrollQueued = false;
  function onScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(function () { scrollQueued = false; updateHeart(); });
  }

  /* ─── Дресс-код: платья и костюмы в цветах палитры ── */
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
  function rebuildDresses(colors) {
    var list = cleanColors(colors);
    var box = document.querySelector('[data-edit="palette"]');
    if (!box || !list.length) return false;
    var sig = list.join(',');
    if (box.dataset.sig === sig) return false;
    box.dataset.sig = sig;
    var shown = box.classList.contains('in');
    box.innerHTML = '';
    list.forEach(function (c) {
      var sp = document.createElement('span');
      sp.className = 'dsw';
      sp.style.setProperty('--c', c.trim());
      box.appendChild(sp);
    });
    if (shown) box.classList.add('in');
    return true;
  }
  function rebuildSuits(colors) {
    var list = cleanColors(colors);
    var box = document.querySelector('[data-edit="menColors"]');
    if (!box || !list.length) return false;
    var sig = list.join(',');
    if (box.dataset.sig === sig) return false;
    box.dataset.sig = sig;
    var shown = box.classList.contains('in');
    box.innerHTML = '';
    var NS = 'http://www.w3.org/2000/svg';
    list.forEach(function (c) {
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'suit');
      svg.setAttribute('viewBox', '0 0 257 308');
      svg.setAttribute('aria-hidden', 'true');
      svg.style.setProperty('--c', c.trim());
      svg.style.setProperty('--b', bowColor(c.trim()));
      var use = document.createElementNS(NS, 'use');
      use.setAttribute('href', '#suit');
      svg.appendChild(use);
      box.appendChild(svg);
    });
    if (shown) box.classList.add('in');
    return true;
  }

  /* ─── Дресс-код: вкладки «Женщины / Мужчины» ─── */
  function showLooks(which, replay) {
    document.querySelectorAll('.looks__tab').forEach(function (b) {
      var on = b.getAttribute('data-look') === which;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.looks__panel').forEach(function (p) {
      var on = p.getAttribute('data-look') === which;
      var was = p.classList.contains('is-active');
      p.classList.toggle('is-active', on);
      p.setAttribute('aria-hidden', on ? 'false' : 'true');
      // открытая вкладка: платья/костюмы «выпрыгивают» заново
      if (on && !was && replay && !REDUCED) {
        var dots = p.querySelector('.rv-pop.in');
        if (dots) { dots.classList.remove('in'); void dots.offsetWidth; dots.classList.add('in'); }
      }
    });
  }

  function initLooks() {
    document.querySelectorAll('.looks__tab').forEach(function (b) {
      b.addEventListener('click', function () { showLooks(b.getAttribute('data-look'), true); });
    });
    // В редакторе подсвеченное (правимое) поле дресс-кода — сразу на экране:
    // скрытая вкладка (visibility) находится и подсвечивается редактором
    if (EDITING && 'MutationObserver' in window) {
      var mo = new MutationObserver(function (list) {
        list.forEach(function (r) {
          if (!r.target.classList || !r.target.classList.contains('wc-editor-flash')) return;
          var panel = r.target.closest('.looks__panel');
          if (panel) showLooks(panel.getAttribute('data-look'));
        });
      });
      document.querySelectorAll('.looks__panel [data-edit]').forEach(function (el) {
        mo.observe(el, { attributes: true, attributeFilter: ['class'] });
      });
    }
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
     Ждём шрифты и пару (не дольше 2 с), потом имена «зажигаются», бусины
     нанизываются, кристаллы падают, пара поднимается. В редакторе, без
     анимации в тарифе и при «меньше движения» — сразу финал (классы ставит
     скрипт в <head>). Своя заставка — «Кристалл» (crystal.js): обложка
     собирается, когда кристалл полетел на её место. */
  function startHero() { fitNames(); ROOT.classList.add('hero-go'); }

  // Редактор: «▶ Посмотреть, как откроется» на обложке (../assets/intro-preview.js)
  function replayHero(done) {
    ROOT.classList.add('no-anim');
    ROOT.classList.remove('hero-go');
    void ROOT.offsetWidth;                       // в начальное положение без обратного хода
    ROOT.classList.remove('no-anim');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        ROOT.classList.add('hero-go');
        setTimeout(done, 3200);
      });
    });
  }

  // Шрифты и фото пары готовы (не дольше 2 с — дальше не ждём)
  function coverReady() {
    var waits = [];
    if (document.fonts && document.fonts.ready) waits.push(document.fonts.ready);
    var photo = document.querySelector('.cover__photo img');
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

  /* ─── Заставка «Кристалл» ─────────────────────────────
     Объёмный кристалл вращается, поднимается по середине, раздваивается и
     встаёт на места обоих кристаллов обложки (crystal.js); обложка собирается
     вокруг. */
  var CRYSTAL = { el: null, ctl: null };

  /* ─── Видео после кристалла (intro-video.js) ──────────
     Кристалл садится на кристаллы над головами пары в первом кадре видео,
     видео играет и тает в обложку. Видео — своё у пары (customData.introVideo:
     «Оживить персонажей» на «Максимуме») или образец, пока на обложке пара по
     умолчанию. Что показывать, решают первые данные страницы (wc:data) — их
     ждём не дольше 1,5 с; страница сама по себе (без них) — образец. */
  var SAMPLE_VIDEO = {
    portrait: { src: 'assets/intro-portrait.mp4', poster: 'assets/intro-start-portrait.webp', clean: 'assets/intro-clean-portrait.webp', w: 810, h: 1080,
      gems: [[220, 56, 68, 132], [388, 144, 65, 128]], track: [[0, 328], [1.5, 330], [2.3, 375], [4.2, 390]], minVis: 0.5, fitW: 660, bg: '#6d9eb2' },
    wide: { src: 'assets/intro-wide.mp4', poster: 'assets/intro-start-wide.webp', clean: 'assets/intro-clean-wide.webp', w: 1600, h: 900,
      gems: [[687, 46, 57, 112], [827, 120, 54, 106]], pos: [0.5, 0.5], minVis: 0.5 }
  };
  var VIDEO = { want: 'sample', st: null, on: false, off: false, ending: false, seen: null };
  var dataSeen = new Promise(function (res) {
    VIDEO.seen = res;
    if (!window.parent || window.parent === window) res();
    setTimeout(res, 1500);
  });

  // Адрес видео/кадра пары: свои загрузки (/uploads/… — с сервера API) или https
  function mediaUrl(u) {
    if (typeof u !== 'string' || !u || /[<>"\s\\]/.test(u)) return '';
    if (/^https:\/\//i.test(u)) return u;
    if (u.charAt(0) === '/' && u.charAt(1) !== '/') return u.indexOf('/invite/') === 0 ? u : (STATE.apiBase || '') + u;
    return '';
  }
  function videoFromData(v) {
    if (!v || typeof v !== 'object') return null;
    var src = mediaUrl(v.src), poster = mediaUrl(v.poster), clean = mediaUrl(v.clean), w = +v.w, h = +v.h;
    var gems = Array.isArray(v.gems) ? v.gems.filter(function (g) {
      return Array.isArray(g) && g.length === 4 && g.every(function (n) { return typeof n === 'number' && isFinite(n); });
    }).slice(0, 2) : [];
    if (!src || !poster || !(w > 0) || !(h > 0) || !gems.length) return null;
    // кадр 9:16 на небе обложки: обрезаем низ, а не кристаллы над головами
    return { src: src, poster: poster, clean: clean, w: w, h: h, gems: gems, pos: [0.5, 0.35], minVis: 0.72 };
  }
  function noteVideo(d) {
    var own = videoFromData(d.introVideo);
    var cover = typeof d.coverPhoto === 'string' ? d.coverPhoto.trim() : '';
    VIDEO.want = own || (!cover || cover.indexOf('/invite/game/') === 0 ? 'sample' : null);
    // в редакторе — кадр заранее в кэше: кнопка показа сразу с видео
    if (EDITING && own) { [own.poster, own.clean].forEach(function (u) { if (u) { var im = new Image(); im.src = u; } }); }
    if (VIDEO.seen) VIDEO.seen();
  }

  function makeStage() {
    if (VIDEO.st) VIDEO.st.destroy();
    VIDEO.st = null;
    var cfg = VIDEO.want;
    if (!cfg || VIDEO.off || REDUCED || !window.WCIntroVideo || !CRYSTAL.el) return null;
    if (cfg === 'sample') {
      var r = CRYSTAL.el.getBoundingClientRect();
      cfg = (r.width || window.innerWidth) >= (r.height || window.innerHeight) ? SAMPLE_VIDEO.wide : SAMPLE_VIDEO.portrait;
    }
    VIDEO.st = window.WCIntroVideo.stage(CRYSTAL.el, cfg);
    return VIDEO.st;
  }
  // Гость: решаем по данным и готовим видео, пока кристалл вращается
  function prepVideo() {
    return dataSeen.then(function () { var st = makeStage(); return st ? st.ready : null; });
  }
  // Полёт начался: видео есть и первый кадр готов — небо тает уже над ним
  function useVideo() {
    var st = VIDEO.st;
    if (!st || VIDEO.off || !VIDEO.want || !st.posterOk) { dropVideo(); return false; }
    VIDEO.on = true;
    st.show();
    return true;
  }
  function dropVideo() {
    if (VIDEO.st) VIDEO.st.destroy();
    VIDEO.st = null;
    VIDEO.on = false;
    if (CRYSTAL.el) CRYSTAL.el.classList.remove('is-video', 'is-out');
  }
  function crystalTargets() { return VIDEO.on && VIDEO.st ? VIDEO.st.targets() : gemTargets(); }
  // Видео кончилось (или гость коснулся экрана) — тает, под ним собирается обложка
  function endVideo() {
    if (VIDEO.ending) return;
    VIDEO.ending = true;
    ROOT.classList.remove('gm-crystal');      // кристаллы обложки — обычным падением сверху
    startHero();
    if (CRYSTAL.el) CRYSTAL.el.classList.add('is-out');
    setTimeout(function () { VIDEO.ending = false; dropVideo(); dropIntro(); }, 820);
  }

  // Куда садятся копии кристалла: картинки кристаллов обложки
  function gemTargets() {
    return Array.prototype.map.call(document.querySelectorAll('.gem--1 img, .gem--2 img'), function (img) {
      return img.getBoundingClientRect();
    });
  }

  function dropIntro() {
    if (CRYSTAL.ctl) CRYSTAL.ctl.stop();
    CRYSTAL.ctl = null;
    if (CRYSTAL.el && CRYSTAL.el.parentNode) CRYSTAL.el.parentNode.removeChild(CRYSTAL.el);
    CRYSTAL.el = null;
    ROOT.classList.remove('gm-intro-on');
  }

  // Гость: заставка уже закрывает страницу (класс gm-intro-on из <head>)
  function playCrystal() {
    var ctl = window.WCCrystal.intro(CRYSTAL.el, {
      mode: REDUCED ? 'reduced' : 'guest',
      ready: REDUCED ? coverReady() : Promise.all([coverReady(), prepVideo()]),
      targets: crystalTargets,
      onFlight: function () { if (!REDUCED && !useVideo()) startHero(); },
      onLand: function () {
        if (VIDEO.on) { CRYSTAL.el.classList.add('is-video'); VIDEO.st.land(); }
        else ROOT.classList.add('gm-landed');
      },
      onDone: function () {
        CRYSTAL.ctl = null;
        if (VIDEO.on && VIDEO.st) VIDEO.st.play(endVideo, true);
        else dropIntro();
      }
    });
    if (!ctl) {                                   // ни WebGL, ни canvas — сразу обложка
      dropVideo();
      dropIntro();
      ROOT.classList.add('gm-landed');
      if (!REDUCED) coverReady().then(startHero);
      return;
    }
    CRYSTAL.ctl = ctl;
  }

  // Редактор: тот же показ слоем на обложке (с видео, если оно есть); обложка
  // под ним — в начало
  function previewCrystal(done) {
    var ip = window.WCIntroPreview;
    if (CRYSTAL.ctl) CRYSTAL.ctl.stop();
    CRYSTAL.ctl = null;
    dropVideo();
    ROOT.classList.add('no-anim', 'gm-crystal');
    ROOT.classList.remove('hero-go', 'gm-landed');
    void ROOT.offsetWidth;
    ip.show(true);
    var build = function () { ROOT.classList.remove('no-anim'); void ROOT.offsetWidth; startHero(); };
    var close = function () { CRYSTAL.ctl = null; dropVideo(); ip.show(false); done(); };
    var melt = function () {
      if (VIDEO.ending) return;
      VIDEO.ending = true;
      ROOT.classList.remove('gm-crystal');
      build();
      CRYSTAL.el.classList.add('is-out');
      setTimeout(function () { VIDEO.ending = false; close(); }, 820);
    };
    var go = function () {
      CRYSTAL.ctl = window.WCCrystal.intro(CRYSTAL.el, {
        mode: 'editor',
        targets: crystalTargets,
        onFlight: function () { if (!useVideo()) build(); },
        onLand: function () {
          if (VIDEO.on) { CRYSTAL.el.classList.add('is-video'); VIDEO.st.land(); }
          else ROOT.classList.add('gm-landed');
        },
        onDone: function () {
          CRYSTAL.ctl = null;
          if (VIDEO.on && VIDEO.st) VIDEO.st.play(melt, false);
          else close();
        }
      });
      if (!CRYSTAL.ctl) {
        dropVideo();
        ip.show(false);
        ROOT.classList.add('gm-landed');
        replayHero(done);
      }
    };
    // первый кадр видео — до старта кристалла (обычно уже в кэше), не дольше 1,5 с
    var st = makeStage();
    if (st && !st.posterOk) {
      Promise.race([st.posterReady, new Promise(function (res) { setTimeout(res, 1500); })]).then(go);
    } else go();
  }
  // Редактор выбрал раздел «Заставка» — кристалл на обложке медленно вращается
  function peekCrystal() {
    if (CRYSTAL.ctl) return;
    CRYSTAL.ctl = window.WCCrystal.intro(CRYSTAL.el, { mode: 'still' });
  }
  function unpeekCrystal() {
    if (CRYSTAL.ctl && !(window.WCIntroPreview && window.WCIntroPreview.isPlaying())) { CRYSTAL.ctl.stop(); CRYSTAL.ctl = null; }
  }

  function initHero() {
    CRYSTAL.el = document.getElementById('gmIntro');
    var swapped = !!(window.WCIntroChoice && window.WCIntroChoice.swapped);
    var crystal = !!(CRYSTAL.el && window.WCCrystal && !swapped && !NO_INTRO);
    if (!crystal) { dropIntro(); ROOT.classList.remove('gm-crystal'); }

    if (EDITING) {
      ROOT.classList.add('no-anim');
      startHero();
      var ip = window.WCIntroPreview;
      if (REDUCED || !ip || !ip.on) { dropIntro(); return; }
      // Общий конверт вместо своей заставки (../assets/intro-choice.js): кнопку
      // ставит он, а после его показа обложка собирается заново (WCHero.replay)
      if (swapped) { window.WCHero = { replay: replayHero }; return; }
      if (crystal) {
        ip.layer(CRYSTAL.el);
        ip.onPeek = peekCrystal;
        ip.onPeekEnd = unpeekCrystal;
        ip.button(previewCrystal);
      } else ip.button(replayHero);
      return;
    }
    if (NO_INTRO) { ROOT.classList.add('no-anim'); startHero(); return; }
    if (crystal) { playCrystal(); return; }
    if (REDUCED) { ROOT.classList.add('no-anim'); startHero(); return; }
    // Конверт закрывает страницу — обложка собирается, когда он откроется
    if (window.WCEnvelope && window.WCEnvelope.active) {
      window.addEventListener('wc:envelope-open', function () {
        coverReady().then(function () { requestAnimationFrame(function () { requestAnimationFrame(startHero); }); });
      }, { once: true });
      return;
    }
    coverReady().then(function () { requestAnimationFrame(function () { requestAnimationFrame(startHero); }); });
  }

  // sections.js: раздел «Заставка» выключен (или тариф без анимации) — сразу обложка.
  // С общим конвертом вместо кристалла WCEnvelope — его, не трогаем
  if (!(window.WCIntroChoice && window.WCIntroChoice.swapped)) window.WCEnvelope = {
    setEnabled: function (on) {
      if (on || EDITING) return;
      VIDEO.off = true;
      if (CRYSTAL.ctl) { CRYSTAL.ctl.finish(); return; }
      if (VIDEO.on) { dropVideo(); ROOT.classList.add('gm-landed'); startHero(); dropIntro(); }
    }
  };

  /* ─── Применение данных ───────────────────────────── */
  // Тексты по умолчанию до 07.12.26 (до слияния с «Созданием семьи»): черновики
  // хранят их как есть — показываем новые. Свои тексты пары не трогаем.
  // Тот же список — в src/lib/game-defaults.ts (поля редактора)
  var OLD_DEFAULTS = {
    wishTitle: ['Пожелания по подаркам', 'Подсказки для гостей'],
    ticker: ['Любовь на максимум', 'Родственные души'],
    brideTraits: ['Королева, Эффектная, Яркая', 'Романтик, Творческая, Весёлая'],
    groomTraits: ['Брутальный, Надёжный, Красивый', 'Надёжный, Заботливый, Душа компании'],
    brideStatLabel: ['Красота', 'Обаяние'],
    groomStatLabel: ['Харизма', 'Романтика']
  };
  function freshDefaults(d) {
    var out = null;
    Object.keys(OLD_DEFAULTS).forEach(function (k) {
      if (d[k] !== OLD_DEFAULTS[k][0]) return;
      out = out || Object.assign({}, d);
      out[k] = OLD_DEFAULTS[k][1];
      // «Красота: 100%» → «Обаяние: 10/10» — значение меняем вместе с подписью
      var v = k.replace('Label', 'Value');
      if (v !== k && d[v] === '100%') out[v] = '10/10';
    });
    return out || d;
  }

  function applyData(d) {
    if (window.WCSections) WCSections.apply(d);
    if (!d) return;
    d = freshDefaults(d);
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

    if (typeof d.hashtag === 'string') STATE.hashtag = d.hashtag;
    applyNames(d.groomName, d.brideName);
    applyDate(d.weddingDate, d.weddingTime);

    setOptText('heroTitle', d.heroTitle);
    setRichText('greetingTitle', d.greetingTitle);
    setParagraphs('inviteText', d.inviteText);
    setRichText('venueTitle', d.venueTitle);
    applyVenue(d);
    setRichText('mapButton', d.mapButton);

    setOptText('storyTitle', d.storyTitle);
    setOptText('pill1', d.pill1);
    setOptText('pill2', d.pill2);
    setOptText('pill3', d.pill3);
    setOptText('storyQuote', d.storyQuote);
    setOptText('meetTitle', d.meetTitle);
    setParagraphs('meetText', d.meetText);
    setOptText('collageTitle', d.collageTitle);

    ['status1', 'status2', 'status3', 'status4'].forEach(function (k) { setOptText(k, d[k]); });
    setOptText('coupleTitle', d.coupleTitle);
    setOptText('brideHead', d.brideHead);
    setOptText('groomHead', d.groomHead);
    applyTraits('brideTraits', d.brideTraits);
    applyTraits('groomTraits', d.groomTraits);
    setOptText('brideStatus', d.brideStatus);
    setOptText('groomStatus', d.groomStatus);
    setOptText('brideStatLabel', d.brideStatLabel);
    setOptText('groomStatLabel', d.groomStatLabel);
    setOptText('brideStatValue', d.brideStatValue);
    setOptText('groomStatValue', d.groomStatValue);
    applyMeter('brideStatValue');
    applyMeter('groomStatValue');
    setOptText('brideGoal', d.brideGoal);
    setOptText('groomGoal', d.groomGoal);
    if (typeof d.ticker === 'string') applyTicker(d.ticker);

    setRichText('menuTitle', d.menuTitle);
    setParagraphs('menuText', d.menuText);
    setOptText('moodHead', d.moodHead);
    setOptText('detailsTitle', d.detailsTitle);
    setOptText('moodNote', d.moodNote);
    setParagraphs('detailsText', d.detailsText);
    setOptText('moodTime', d.moodTime);

    setOptText('wishTitle', d.wishTitle);
    applyTips(d.tips);
    setRichText('programTitle', d.programTitle);

    setOptText('funTitle', d.funTitle);
    setParagraphs('funText', d.funText);
    applyPrice(d.priceList);
    setOptText('photoTitle', d.photoTitle);
    setOptText('photoText', d.photoText);
    applyHashtag();

    setRichText('dressTitle', d.dressTitle);
    setParagraphs('dressText', d.dressText);
    setRichText('surveyTitle', d.surveyTitle);
    setOptText('surveyText', d.surveyText);
    setOptText('closingTitle', d.closingTitle);
    setRichText('countdownTitle', d.countdownTitle);

    ['coverPhoto', 'storyPhoto', 'collage1', 'collage2', 'collage3', 'collage4', 'collage5', 'collage6', 'collage7', 'bridePhoto', 'groomPhoto']
      .forEach(function (k) { setImg(k, d[k]); });
    // Дресс-код: в редакторе правку сразу видно — открываем её вкладку
    // (первые данные после загрузки вкладку не переключают)
    var looksReady = STATE.looksSeen, showTab = '';
    [['dressCodePhoto', 'women'], ['dressPhoto2', 'women'], ['dressPhoto3', 'women'],
     ['dressMan1', 'men'], ['dressMan2', 'men'], ['dressMan3', 'men']].forEach(function (k) {
      if (setImg(k[0], d[k[0]])) showTab = k[1];
      if (d[k[0]] != null) STATE.looksSeen = true;
    });
    if (window.WCPhotoFrame) window.WCPhotoFrame.apply(d.photoFrames);   // кадрирование фото в рамках

    if (rebuildDresses(d.dressCodeColors)) showTab = 'women';
    if (rebuildSuits(d.menColors)) showTab = 'men';
    if (d.dressCodeColors != null || d.menColors != null) STATE.looksSeen = true;
    if (EDITING && looksReady && showTab) showLooks(showTab);

    applySchedule(d.schedule);
    rebuildDrinks(d.drinks);
    syncWaves();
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
    if (msg && msg.type === 'wc:data' && msg.payload) { applyData(msg.payload); noteVideo(msg.payload); }
  });

  function init() {
    document.querySelectorAll('img[data-edit]').forEach(function (img) {
      img.setAttribute('data-def', img.getAttribute('src') || '');
    });
    initReveal();
    applySchedule(DEFAULT_SCHEDULE);
    rebuildSuits(DEFAULT_MEN);
    applyTicker();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { layoutTrack(); fitNames(); syncWaves(); }, { passive: true });
    window.addEventListener('load', function () { layoutTrack(); fitNames(); });
    if ('ResizeObserver' in window) {
      var prog = document.getElementById('prog');
      if (prog) new ResizeObserver(function () { layoutTrack(); }).observe(prog);
    }
    bindFormOptions();
    initLooks();
    initCards();
    initRsvp();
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
