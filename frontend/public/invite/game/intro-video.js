/* ============================================================
   «Новый уровень» — видео после кристалла (07.12.26).

   Просьба владельца — объединить «Новый уровень» и «Создание семьи»:
   кристалл крутится и раздваивается, как раньше, а копии садятся на
   кристаллы над головами пары в ПЕРВОМ кадре видео; видео играет (вихрь →
   свадебные наряды → поцелуй) и тает в обычную обложку.

   Видео бывает двух видов:
   — своё у пары: «Оживить персонажей» на «Максимуме» (нейросеть по ИИ-
     персонажам, backend/src/lib/aiVideo.ts) → customData.introVideo
     { src, poster, clean, w, h, gems: [[x, y, w, h], …] } — кадр 9:16 на небе
     обложки, места кристаллов первого кадра известны с его сборки;
   — образец (видео владельца из «Создания семьи») — пока на обложке
     пара по умолчанию; на телефоне кадр 3:4, на компьютере 16:9.

   Пока кристалл летит, под ним «чистый» первый кадр (clean — без кристаллов
   над головами: иначе в полёте видно и копии, и нарисованные кристаллы); копии
   садятся на пустые места, и под ними проявляется настоящий первый кадр
   (poster, с кристаллами) — копии тают в нарисованные, видео начинается.

   Кадр вписывается в слой заставки сам, без object-fit — так известно, где
   на экране кристаллы первого кадра: «как cover», если обрезка не съедает
   больше (1 − minVis) кадра, иначе «как contain» по высоте (видео 9:16 на
   компьютере — колонкой посередине, поля — небо того же цвета, края кадра
   мягко растворяются).

   API (script.js):
     WCIntroVideo.stage(layer, cfg) → st | null
       layer — .gm-intro; cfg — { src, poster, clean, w, h, gems, pos: [x, y], minVis, track }
       track — где пара по ходу ролика: [[секунда, x в кадре], …]; кадр плавно
               держит её посередине экрана (в образце пара стоит левее середины
               и к концу съезжает вправо)
       st.ready     — Promise: постер готов, видео может играть (не дольше 3,5 с)
       st.posterOk  — постер загружен: без него видео не начинаем
       st.posterReady — Promise: постер загружен (или не загрузился)
       st.targets() — места кристаллов первого кадра (для WCCrystal.intro)
       st.show()    — слой видео виден (под небом кристалла), «чистый» кадр
       st.land()    — кристалл сел: настоящий первый кадр с кристаллами
       st.play(end, skippable) — играть; end(reason) — пора растворяться:
                      конец, сбой, долгая загрузка или касание гостя
       st.destroy() — остановить и убрать (освобождает видео)
   ============================================================ */
(function () {
  'use strict';
  if (window.WCIntroVideo) return;

  var READY_MAX = 3500;     // мс: дольше постер/видео не ждём — кристалл уже на 4 с
  var START_MAX = 2500;     // мс: видео так и не пошло — не держим гостя
  var STALL_MAX = 3000;     // мс: застряло посреди
  var TAIL = 4;             // с: запас к длине ролика на всякий случай

  function trackAt(track, t) {
    var i = 1;
    while (i < track.length && track[i][0] < t) i++;
    var a = track[i - 1], b = track[i];
    if (!b) return a[1];
    var k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
    return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k);
  }

  function layout(box, cfg, t) {
    var w = cfg.w, h = cfg.h;
    var cover = Math.max(box.w / w, box.h / h), contain = Math.min(box.w / w, box.h / h);
    var minVis = cfg.minVis || 0.72;
    var s = box.w / (w * cover) >= minVis && box.h / (h * cover) >= minVis ? cover : contain;
    if (cfg.fitW) s = Math.min(s, box.w / cfg.fitW);   // пара целиком по ширине: лучше небо сверху, чем срезанные плечи
    var dw = w * s, dh = h * s;
    var px = cfg.pos ? cfg.pos[0] : 0.5, py = cfg.pos ? cfg.pos[1] : 0.5;
    var left = dw < box.w ? (box.w - dw) / 2
      : cfg.track ? Math.min(0, Math.max(box.w - dw, box.w / 2 - trackAt(cfg.track, t || 0) * s))   // пара — посередине, без пустых полос
      : (box.w - dw) * px;
    var top = dh < box.h ? box.h - dh : (box.h - dh) * py;    // узкий кадр — по низу: пара стоит на краю экрана
    return { s: s, left: left, top: top, w: dw, h: dh, bandX: dw < box.w - 1, bandY: dh < box.h - 1 };
  }

  function stage(layer, cfg) {
    if (!layer || !cfg || !cfg.src || !cfg.poster || !(cfg.w > 0) || !(cfg.h > 0)) return null;
    var gems = (cfg.gems || []).slice().sort(function (a, b) { return a[0] - b[0]; });

    var root = document.createElement('div');
    root.className = 'gm-vid';
    if (cfg.bg) root.style.background = cfg.bg;      // цвет верха кадра: небо над узким кадром без шва
    root.setAttribute('aria-hidden', 'true');
    var frame = document.createElement('div');
    frame.className = 'gm-vid__frame';
    var poster = new Image();             // первый кадр, с кристаллами
    poster.className = 'gm-vid__poster';
    poster.alt = '';
    poster.decoding = 'async';
    var plate = cfg.clean ? new Image() : null;   // он же без кристаллов — под полёт
    if (plate) { plate.className = 'gm-vid__clean'; plate.alt = ''; plate.decoding = 'async'; }
    var video = document.createElement('video');
    video.className = 'gm-vid__video';
    // iOS играет сам только беззвучное и «в странице» — до src
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('disablepictureinpicture', '');
    video.setAttribute('disableremoteplayback', '');
    video.preload = 'auto';
    frame.appendChild(poster);
    if (plate) frame.appendChild(plate);
    frame.appendChild(video);
    root.appendChild(frame);
    layer.insertBefore(root, layer.firstChild);      // под небом и кристаллом

    var st = { posterOk: false, lay: null, dead: false };
    var timers = [];
    function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }

    function place() {
      if (st.dead) return;
      var r = layer.getBoundingClientRect();
      var box = { w: r.width || window.innerWidth, h: r.height || window.innerHeight };
      var L = st.lay = layout(box, cfg, video.currentTime);
      frame.style.left = L.left + 'px';
      frame.style.top = L.top + 'px';
      frame.style.width = L.w + 'px';
      frame.style.height = L.h + 'px';
      frame.classList.toggle('is-band-x', L.bandX);
      frame.classList.toggle('is-band-y', L.bandY && !L.bandX);
    }
    place();
    window.addEventListener('resize', place);

    function loaded(img, src) {
      return new Promise(function (res) {
        img.onload = function () {
          var ok = function () { res(true); };
          if (img.decode) img.decode().then(ok, ok); else ok();
        };
        img.onerror = function () { res(false); };
        img.src = src;
      });
    }
    var posterReady = Promise.all([loaded(poster, cfg.poster), plate ? loaded(plate, cfg.clean) : true]).then(function (r) {
      st.posterOk = !!r[0];
      if (plate && !r[1]) { plate.parentNode.removeChild(plate); plate = null; }   // без «чистого» — сразу кадр с кристаллами
    });
    st.posterReady = posterReady;
    var videoReady = new Promise(function (res) {
      if (video.readyState >= 3) { res(); return; }
      video.addEventListener('canplay', function () { res(); }, { once: true });
      video.addEventListener('error', function () { res(); }, { once: true });
    });
    video.src = cfg.src;
    try { video.load(); } catch (e) {}
    st.ready = Promise.race([
      Promise.all([posterReady, videoReady]),
      new Promise(function (res) { setTimeout(res, READY_MAX); })
    ]);

    st.targets = function () {
      var r = layer.getBoundingClientRect(), L = st.lay || layout({ w: r.width, h: r.height }, cfg);
      return gems.map(function (g) {
        return { left: r.left + L.left + g[0] * L.s, top: r.top + L.top + g[1] * L.s, width: g[2] * L.s, height: g[3] * L.s };
      });
    };

    st.show = function () { place(); root.classList.add('is-on'); };
    st.land = function () { root.classList.add('is-landed'); };

    st.play = function (end, skippable) {
      var done = false, stall = 0;
      function finish(reason) {
        if (done || st.dead) return;
        done = true;
        off();
        end(reason);
      }
      function onSkip() { finish('skip'); }
      function off() {
        window.removeEventListener('wheel', onSkip);
        window.removeEventListener('touchmove', onSkip);
        window.removeEventListener('keydown', onSkip);
        layer.removeEventListener('pointerdown', onSkip);
      }
      if (skippable) {
        layer.addEventListener('pointerdown', onSkip);
        window.addEventListener('wheel', onSkip, { passive: true });
        window.addEventListener('touchmove', onSkip, { passive: true });
        window.addEventListener('keydown', onSkip);
      }
      video.addEventListener('ended', function () { finish('ended'); });
      video.addEventListener('error', function () { finish('error'); });
      video.addEventListener('playing', function () { clearTimeout(stall); root.classList.add('is-playing'); });
      video.addEventListener('waiting', function () { clearTimeout(stall); stall = later(function () { finish('stall'); }, STALL_MAX); });
      later(function () { if (video.paused || !(video.currentTime > 0)) finish('slow'); }, START_MAX);
      var len = isFinite(video.duration) && video.duration > 0 ? video.duration : 8;
      later(function () { finish('cap'); }, (len + TAIL) * 1000);
      st.halt = function () { done = true; off(); };        // убрать без растворения
      if (cfg.track) (function follow() { if (!done && !st.dead) { place(); requestAnimationFrame(follow); } })();
      var p;
      try { video.currentTime = 0; p = video.play(); } catch (e) { finish('blocked'); return; }
      // «Экономия заряда» на iPhone и т.п. запрещают даже беззвучное — сразу к обложке
      if (p && p.catch) p.catch(function () { finish('blocked'); });
    };

    st.destroy = function () {
      if (st.dead) return;
      if (st.halt) st.halt();
      st.dead = true;
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', place);
      try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) {}
      if (root.parentNode) root.parentNode.removeChild(root);
    };
    return st;
  }

  window.WCIntroVideo = { stage: stage, _layout: layout };
})();
