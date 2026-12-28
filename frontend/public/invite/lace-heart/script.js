/* «Кружевное сердце». Рисунки и надписи образца взяты из SVG.
   У каждой заменяемой надписи есть текстовый эквивалент и свой слой data-ink. */
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const byId = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const editing = params.get('editing') === '1';
  const STATE = { apiBase: params.get('apiBase') || '', slug: params.get('slug') || '' };

  function safeHref(value) {
    if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return '#';
    try {
      const url = new URL(value);
      return url.username || url.password ? '#' : url.href;
    } catch { return '#'; }
  }

  function imageUrl(url) {
    if (typeof url !== 'string' || /[<>"\\\x00-\x20]/.test(url)) return '';
    if (/^\/uploads\//.test(url)) return (STATE.apiBase || '') + url;
    if (/^(\/invite\/|assets\/|blob:|data:image\/(png|jpeg|gif|webp);base64,)/i.test(url)) return url;
    const link = safeHref(url);
    return link === '#' ? '' : link;
  }

  const originals = new Map();
  document.querySelectorAll('[data-ink]').forEach(node => originals.set(node, node.textContent));
  function showOriginal(node, value) {
    const same = originals.get(node) === value;
    node.classList.toggle('original', same);
    byId(node.dataset.ink).toggleAttribute('hidden', !same);
  }

  function greeting(node, text) {
    const split = text.match(/^(Дорог(?:ие|ой|ая)|Уважаем(?:ые|ый|ая)|Семья)\s+(.+)$/i);
    if (!split) return;
    const heading = document.createElement('b');
    heading.textContent = split[1];
    const names = document.createElement('span');
    names.textContent = split[2];
    node.replaceChildren(heading, names);
  }

  // Длинная строка вписывается в отведённое ей место, соседние поля не сдвигаются.
  function fit(node) {
    if (!node.clientWidth || !node.clientHeight) return;
    node.style.fontSize = '';
    let size = parseFloat(getComputedStyle(node).fontSize);
    for (let i = 0; i < 24; i++) {
      if (node.scrollHeight <= node.clientHeight + 1 && node.scrollWidth <= node.clientWidth) break;
      size *= .93;
      node.style.fontSize = size + 'px';
    }
  }

  let fitFrame;
  function fitAll() {
    cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(() => {
      document.querySelectorAll('[data-ink]:not(.original), .program li:not(.original) > *').forEach(fit);
    });
  }

  const menuText = $('.menu-text');
  const defaultMenu = menuText.textContent;
  const defaultLead = $('.survey-lead').textContent;
  function applyMenu() {
    // В ранних черновиках сохранились заглушки из исходного SVG.
    const oldText = STATE.menuText === 'Мы будем рады видеть вас в элегантных вечерних нарядах';
    const topic = STATE.menuTopic;
    $('[data-edit="menuTopic"]').textContent = typeof topic === 'string' && topic !== 'Тема' ? topic.trim() : '';
    const text = typeof STATE.menuText === 'string' && !oldText ? STATE.menuText.trim() : defaultMenu;
    const menuEnabled = STATE.wcMenu?.askMenu || $('[data-wc-q="menu"]');
    const dietEnabled = STATE.wcMenu?.askDiet || $('[data-wc-q="allergy"]');
    menuText.textContent = text === defaultMenu && !(WCSections.enabled('rsvp') && menuEnabled && dietEnabled)
      ? 'Если у вас есть аллергия или особые пожелания к меню, пожалуйста, сообщите нам заранее.'
      : text;
    if (typeof STATE.surveyText === 'string') {
      $('.survey-lead').textContent = oldText && !STATE.surveyText ? defaultLead : STATE.surveyText.trim();
    }
  }

  function applyText(d) {
    for (const node of originals.keys()) {
      const key = node.dataset.edit;
      if (!key || typeof d[key] !== 'string') continue;
      const text = d[key].trim() || (node.closest('button') ? originals.get(node) : '');
      showOriginal(node, text);
      node.textContent = text;
      if (key === 'greetingTitle' && !node.classList.contains('original')) greeting(node, text);
    }
    const address = $('.address');
    for (const key of ['venue', 'venueAddress']) {
      if (typeof d[key] === 'string') $('main [data-edit="' + key + '"]').textContent = d[key].trim();
    }
    showOriginal(address, address.textContent);
    applyMenu();
    if (typeof d.weddingDate === 'string') {
      const date = $('.lace-date');
      const [y, m, day] = d.weddingDate.split('-');
      date.textContent = day ? [day, m, y.slice(-2)].join(' | ') : originals.get(date);
      showOriginal(date, date.textContent);
    }
    document.title = $('.lace-groom').textContent + ' и ' + $('.lace-bride').textContent + ' — приглашение на свадьбу';
    fitAll();
  }

  // В SVG подчёркнута первая вкладка и есть один ряд фото. До загрузки
  // второго комплекта используем для обеих вкладок ровно эти три слота.
  const men = byId('menswear'), women = byId('womenswear');
  [...women.children].forEach((item, index) => {
    const copy = item.cloneNode(true);
    copy.querySelector('img').dataset.edit = 'dressMan' + (index + 1);
    men.append(copy);
  });
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  function selectTab(tab) {
    for (const button of tabs) {
      const selected = tab === button;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      byId(button.getAttribute('aria-controls')).hidden = !selected;
    }
    WCPhotoFrame.apply(STATE.photoFrames);
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const next = tabs[e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - i];
      selectTab(next);
      next.focus();
    });
  });

  const images = [...document.querySelectorAll('img[data-edit]')];
  const defaults = new Map(images.map(img => [img, img.src]));
  let receivedPhotos = false;
  function applyPhotos(d) {
    for (const img of images) {
      const key = img.dataset.edit;
      const src = imageUrl(STATE[key]) || defaults.get(img);
      if (img.src !== new URL(src, location.href).href) {
        img.src = src;
        const panel = img.closest('[role="tabpanel"]');
        if (panel && editing && receivedPhotos && key in d) selectTab(byId(panel.getAttribute('aria-labelledby')));
      }
    }
    if (images.some(img => img.dataset.edit in d)) receivedPhotos = true;
    WCPhotoFrame.apply(STATE.photoFrames);
  }

  function palette(colors) {
    if (!Array.isArray(colors)) return;
    const list = colors.filter(c => typeof c === 'string' && /^#[\da-f]{6}$/i.test(c));
    const box = $('.palette');
    box.replaceChildren();
    box.setAttribute('aria-label', list.join(', '));
    const same = list.join().toLowerCase() === '#a90725,#c5dbf0,#630819,#e0dcd2';
    byId('colors').toggleAttribute('hidden', !same);
    if (same) return;
    box.style.setProperty('--count', list.length);
    for (const color of list) {
      const dot = document.createElement('i');
      dot.style.backgroundColor = color;
      box.append(dot);
    }
  }

  const program = $('.program');
  const list = $('.program ol');
  const sampleEvents = [...list.children].map(row => [...row.children].map(n => n.textContent));
  const track = $('#track path');
  const marker = $('.marker');
  let length = 0;
  let previousSchedule;
  function schedule(events) {
    if (!Array.isArray(events) || !events.length || JSON.stringify(events) === previousSchedule) return;
    previousSchedule = JSON.stringify(events);
    const rows = events.filter(e => e && typeof e.title === 'string');
    if (!rows.length) return;
    list.replaceChildren();
    const height = 2185 + (rows.length - 3) * 460;
    program.style.setProperty('--height', height);
    program.classList.toggle('extended', rows.length !== 3);
    byId('track').setAttribute('viewBox', '0 0 1024 ' + height);
    for (const id of ['line', 'event1', 'event2', 'event3']) byId(id).setAttribute('hidden', '');
    let path = 'M686 590';
    rows.forEach((event, i) => {
      const row = document.createElement('li');
      const values = [event.time || '', event.title, event.desc || ''];
      ['time', 'h3', 'p'].forEach((tag, j) => {
        const node = document.createElement(tag);
        node.textContent = values[j];
        row.append(node);
      });
      if (rows.length === 3 && values.every((v, j) => v === sampleEvents[i][j])) {
        row.className = 'original';
        byId('event' + (i + 1)).removeAttribute('hidden');
      }
      list.append(row);
      const y = 590 + i * 460;
      const x = i % 2 ? 270 : 770;
      const last = i === rows.length - 1;
      const endX = i % 2 ? 686 : 336;
      path += last
        ? ' C' + x + ' ' + (y + 210) + ' ' + (1024 - x) + ' ' + (y + 260) + ' ' + endX + ' ' + (y + 333)
        : ' C' + x + ' ' + (y + 300) + ' ' + (1024 - x) + ' ' + (y + 108) + ' ' + endX + ' ' + (y + 460);
    });
    if (rows.length === 3) {
      byId('line').removeAttribute('hidden');
      // Ось пунктирной линии макета (сама линия в оригинале разбита на контуры штрихов).
      path = 'M686 590 C794 765 673 824 509 846 C365 865 294 938 287 1050 ' +
        'C295 1177 357 1256 467 1303 C610 1357 738 1430 728 1555 C710 1767 575 1850 332 1841';
    }
    track.setAttribute('d', path);
    length = track.getTotalLength();
    moveMarker();
    fitAll();
  }

  function moveMarker() {
    if (!length || !program.offsetWidth) return;
    const box = program.getBoundingClientRect();
    const unit = box.width / 1024;
    const progress = (innerHeight * .5 - box.top - 590 * unit) / (box.height - 930 * unit);
    const point = track.getPointAtLength(Math.max(0, Math.min(1, progress)) * length);
    marker.style.transform = 'translate(' + (point.x - 686) * unit + 'px,' + (point.y - 590) * unit + 'px)';
  }
  function refreshLayout() { fitAll(); moveMarker(); }
  window.addEventListener('scroll', moveMarker, { passive: true });
  window.addEventListener('resize', refreshLayout);
  window.addEventListener('orientationchange', refreshLayout);
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(refreshLayout);
    ro.observe($('.invite'));
    ro.observe($('.lace-front'));
  }
  schedule(sampleEvents.map(([time, title, desc]) => ({ time, title, desc })));

  const map = byId('mapDialog');
  const form = byId('rsvpForm');
  const mapButton = $('.map-trigger');
  mapButton.addEventListener('click', () => map.showModal());
  map.querySelector('.close').addEventListener('click', () => map.close());
  map.addEventListener('click', e => {
    if (e.target !== map) return;
    const r = map.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) map.close();
  });

  function applyMap() {
    const address = $('[data-edit="venueAddress"]').textContent;
    const venue = $('[data-edit="venue"]').textContent;
    const link = safeHref(STATE.mapLink);
    const show = WCSections.enabled('map') && WCSections.enabled('venue') && STATE.showMap !== false;
    mapButton.hidden = !address && !venue && link === '#';
    if (!show || mapButton.hidden) map.close();
    WCMap.set({ address, venue, mapLink: link === '#' ? '' : link, point: STATE.mapPoint, show });
  }

  let drinkSignature;
  function drinks(options) {
    if (!Array.isArray(options) || drinkSignature === JSON.stringify(options)) return;
    drinkSignature = JSON.stringify(options);
    const box = $('[data-edit="drinks"]');
    box.querySelectorAll('label').forEach(label => label.remove());
    for (const option of options) {
      if (!option || !option.label) continue;
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.name = 'drink';
      input.value = option.value || option.label;
      input.disabled = STATE.rsvpDrinks === false;
      label.append(input, String(option.label));
      box.append(label);
    }
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    if (submit.disabled) return;
    const error = byId('rsvpError');
    error.textContent = '';
    const data = new FormData(form);
    const guestName = data.get('guestName').trim();
    const attend = data.get('attend');
    if (!guestName || !attend) {
      error.textContent = !guestName ? 'Укажите ваше имя' : 'Отметьте, получится ли прийти';
      form.querySelector(!guestName ? '[name="guestName"]' : '[name="attend"]').focus();
      return;
    }
    submit.disabled = true;
    try {
      if (STATE.slug && !editing) {
        const body = {
          guestName, guestToken: STATE.guestToken || '', attending: attend === 'yes',
          drinkChoice: attend === 'no' ? '' : data.getAll('drink').join(','),
          wishes: '', ...WCRsvp.payload(form),
        };
        const res = await fetch((STATE.apiBase || '') + '/api/rsvp/' + encodeURIComponent(STATE.slug), {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
        if (!res.ok) {
          const info = await res.json().catch(() => ({}));
          error.textContent = info.error || 'Не удалось отправить ответ. Попробуйте ещё раз.';
          return;
        }
      }
      form.hidden = true;
      $('.survey-lead').hidden = true;
      const thanks = byId('rsvpThanks');
      thanks.hidden = false;
      thanks.focus({ preventScroll: true });
      thanks.scrollIntoView({ block: 'center', behavior: 'instant' });
    } catch {
      error.textContent = 'Нет связи с сервером. Попробуйте ещё раз.';
    } finally { submit.disabled = false; }
  });

  function applyData(d) {
    Object.assign(STATE, d);
    WCSections.apply(d);
    applyText(d);
    applyPhotos(d);
    applyMap();
    palette(d.dressCodeColors);
    schedule(d.schedule);
    drinks(d.drinks);
    if (d.guestName && !form.elements.guestName.value) form.elements.guestName.value = d.guestName;
    if ('musicUrl' in d) WCMusic.set(imageUrl(d.musicUrl));
  }

  window.addEventListener('message', e => {
    if (e.origin !== window.location.origin || e.source !== window.parent) return;
    if (e.data?.type === 'wc:data' && e.data.payload) applyData(e.data.payload);
  });
  const initial = {};
  for (const [param, key] of [['groom', 'groomName'], ['bride', 'brideName'], ['date', 'weddingDate']]) {
    if (params.has(param)) initial[key] = params.get(param);
  }
  // При открытии HTML напрямую или из первого выпуска шаблона список
  // вопросов может отсутствовать. Явный выбор пары, включая [], имеет приоритет.
  WCRsvp.config({ rsvpQuestions: ['menu', 'allergy'] });
  applyData(initial);
  document.fonts.ready.then(fitAll);
  document.fonts.addEventListener('loadingdone', fitAll);
  if (parent !== window) parent.postMessage({ type: 'wc:ready' }, location.origin);
})();
