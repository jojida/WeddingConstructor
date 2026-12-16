/* ============================================================
   MUSIC.JS — фоновая мелодия приглашения (общий модуль шаблонов).
   Подключается ДО script.js шаблона; script.js вызывает
   WCMusic.set(url) в applyData. Кнопка добавляется поверх дизайна
   и не влияет на вёрстку. Без url кнопки нет вовсе.
   ============================================================ */
(function () {
  'use strict';
  if (window.WCMusic) return;                 // защита от двойного подключения

  var audio = null, btn = null, src = '', playing = false, armed = false;
  var enabled = true;
  // В редакторе музыка не должна включаться сама — пара правит текст в тишине.
  var EDITING = window.location.search.indexOf('editing=1') !== -1;

  /* Кнопка — своя у каждого шаблона: форма, цвет и знак из его палитры (SKINS ниже).
     Одинаково везде: нота (или пластинка) и косая черта, когда музыка выключена, —
     понятно без подписи; у играющей — тихая анимация знака. Размер 42 px, как раньше. */
  var NOTE = '<path d="M9 18V5l10-2v13"/><circle class="mc-h" cx="6" cy="18" r="3"/><circle class="mc-h" cx="16" cy="16" r="3"/>';
  var NOTES = '<path d="M8.5 18V6.5l11-2V16"/><path d="M8.5 10.5l11-2"/><circle class="mc-h" cx="5.8" cy="18" r="2.7"/><circle class="mc-h" cx="16.8" cy="16" r="2.7"/>';
  var VINYL = '<circle cx="12" cy="12" r="11" fill="#0b0b0b" stroke="none"/><circle cx="12" cy="12" r="8.2" fill="none" stroke="#555" stroke-width=".6"/>' +
    '<circle cx="12" cy="12" r="6" fill="none" stroke="#444" stroke-width=".6"/><circle cx="12" cy="12" r="3.6" fill="#a83e3d" stroke="none"/>' +
    '<circle cx="12" cy="12" r=".9" fill="#fffaf2" stroke="none"/><path d="M5 6.5A8.6 8.6 0 0 1 9 3.6" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1"/>';
  var SLASH = '<line class="mc-slash mc-halo" x1="3.5" y1="3.5" x2="20.5" y2="20.5"/><line class="mc-slash" x1="3.5" y1="3.5" x2="20.5" y2="20.5"/>';
  var GLYPH = { note: NOTE, notes: NOTES, vinyl: VINYL };

  var ROUND = '--mc-r:50%;';
  var HEART = 'clip-path:path("M21 37.5C8 28 3 21.5 3 14.5 3 8.8 7.3 5 12.3 5c3.5 0 6.7 2 8.7 5.2C23 7 26.2 5 29.7 5 34.7 5 39 8.8 39 14.5c0 7-5 13.5-18 23z");';
  var ARCH = '--mc-w:36px;--mc-h:46px;--mc-r:50% 50% 6px 6px / 42% 42% 6px 6px;';
  /* id шаблона → [знак, переменные стиля, запасные правила]. Контраст знака к фону ≥ 3:1. */
  var SKINS = {
    'default':       ['note', ROUND + '--mc-bg:rgba(255,255,255,.92);--mc-fg:#2b2b2b;--mc-halo:#fff;--mc-f:drop-shadow(0 3px 8px rgba(0,0,0,.22))'],
    mediterranean:   ['note', ROUND + '--mc-bg:#114e88;--mc-fg:#dbebff;--mc-halo:#114e88;--mc-f:drop-shadow(0 3px 8px rgba(17,78,136,.4))'],
    powder:          ['notes', '--mc-bg:#f5c6c0;--mc-fg:#7e3b36;--mc-halo:#f5c6c0;--mc-f:drop-shadow(0 4px 7px rgba(148,80,74,.3));--mc-gp:2px;--mc-bgan:mc-beat 1.6s ease-in-out infinite;' + HEART],
    tenderness:      ['note', ROUND + '--mc-bg:#fff8f0;--mc-fg:#6b4f2f;--mc-halo:#fff8f0;--mc-ring:inset 0 0 0 1px #cfaa8e,inset 0 0 0 4px #fff8f0,inset 0 0 0 5px #e4c49c;--mc-f:drop-shadow(0 3px 8px rgba(107,79,47,.25));--mc-an:mc-sway 3s ease-in-out infinite'],
    velvet:          ['note', ROUND + '--mc-bg:radial-gradient(circle at 35% 30%,#6a1426,#3d0915 72%);--mc-fg:#ecd3a2;--mc-halo:#3d0915;--mc-ring:inset 0 0 0 2px #c9a35c,inset 0 0 0 3.5px #3d0915;--mc-f:drop-shadow(0 4px 9px rgba(72,12,25,.55));--mc-hd:#ecd3a2;--mc-an:mc-glow 2.6s ease-in-out infinite'],
    ivory:           ['note', ROUND + '--mc-bg:rgba(255,255,255,.9);--mc-fg:#111;--mc-halo:#fff;--mc-ring:inset 0 0 0 1px #111;--mc-f:drop-shadow(0 2px 6px rgba(0,0,0,.18));--mc-sw:1.3'],
    game:            ['notes', '--mc-w:36px;--mc-h:48px;--mc-bg:linear-gradient(160deg,#d4ff8a 0%,#55da5c 45%,#1f9a4a 100%);--mc-fg:#06371a;--mc-halo:#55da5c;--mc-hd:#06371a;--mc-f:drop-shadow(0 0 8px rgba(18,255,255,.6));--mc-bgan:mc-bob 2.6s ease-in-out infinite;clip-path:polygon(50% 0,100% 36%,50% 100%,0 36%);'],
    strawberry:      ['notes', ROUND + '--mc-bg:#df3d74;--mc-fg:#fff;--mc-halo:#df3d74;--mc-hd:#fff;--mc-ring:0 0 0 3px #fff,0 4px 0 3px rgba(0,0,0,.07);--mc-f:drop-shadow(0 4px 6px rgba(223,61,116,.35));--mc-rot:-8deg;--mc-an:mc-wiggle 1.8s ease-in-out infinite'],
    photobooth:      ['vinyl', ROUND + '--mc-bg:transparent;--mc-fg:#fff;--mc-halo:#000;--mc-gs:42px;--mc-f:drop-shadow(0 3px 6px rgba(0,0,0,.35));--mc-an:mc-spin 3.2s linear infinite'],
    sketch:          ['note', '--mc-r:58% 42% 52% 48% / 46% 56% 44% 54%;--mc-bg:#fff4c2;--mc-fg:#1d1d1d;--mc-halo:#fff4c2;--mc-hd:#e85d86;--mc-ring:inset 0 0 0 2px #1d1d1d;--mc-f:drop-shadow(2px 3px 0 #e85d86);--mc-sw:2;--mc-an:mc-wobble 1.6s ease-in-out infinite'],
    turquoise:       ['note', ROUND + '--mc-bg:linear-gradient(145deg,#15a3ae,#0e7c86 60%,#0a5c64);--mc-fg:#fff;--mc-halo:#0e7c86;--mc-ring:inset 0 0 0 1.5px #be9253;--mc-f:drop-shadow(0 4px 8px rgba(14,124,134,.4));--mc-an:mc-glow 2.8s ease-in-out infinite'],
    vitrage:         ['note', ARCH + '--mc-bg:#556f95;--mc-fg:#f0f7ff;--mc-halo:#556f95;--mc-ring:inset 0 0 0 2px #f0f7ff,inset 0 0 0 3.5px #45513c;--mc-f:drop-shadow(0 4px 8px rgba(85,111,149,.45));--mc-an:mc-glow 2.8s ease-in-out infinite'],
    forest:          ['note', ROUND + '--mc-bg:#4a552d;--mc-fg:#f1ead9;--mc-halo:#4a552d;--mc-ring:inset 0 0 0 1px #a0a496,inset 0 0 0 4px #4a552d,inset 0 0 0 5px #a0a496;--mc-f:drop-shadow(0 3px 8px rgba(40,50,20,.4))'],
    'garden-evening':['note', ROUND + '--mc-bg:radial-gradient(circle at 40% 35%,#f9dd8e,#e0a93c 70%,#c3881e);--mc-fg:#3a2706;--mc-halo:#e0a93c;--mc-f:drop-shadow(0 0 10px rgba(243,193,90,.75));--mc-bgan:mc-flicker 3.4s ease-in-out infinite'],
    'garden-arch':   ['note', ARCH + '--mc-bg:#b3c29d;--mc-fg:#243020;--mc-halo:#b3c29d;--mc-ring:inset 0 0 0 2px #c98ba0;--mc-f:drop-shadow(0 4px 8px rgba(80,100,60,.35));--mc-an:mc-sway 3s ease-in-out infinite'],
    floral:          ['note', ROUND + '--mc-bg:#e9e4d9;--mc-fg:#5b4a28;--mc-halo:#e9e4d9;--mc-ring:inset 0 0 0 1px #947f57;--mc-f:drop-shadow(0 3px 7px rgba(90,75,40,.28))'],
    calla:           ['note', ROUND + '--mc-bg:#eeeae2;--mc-fg:#5a4b38;--mc-halo:#eeeae2;--mc-ring:inset 0 0 0 1px #8c967b;--mc-f:drop-shadow(0 3px 7px rgba(90,75,56,.28))'],
    angels:          ['note', ROUND + '--mc-bg:#f3e6d7;--mc-fg:#3c3333;--mc-halo:#f3e6d7;--mc-ring:inset 0 0 0 1.5px #d6b799,0 0 0 4px rgba(214,183,153,.4);--mc-f:drop-shadow(0 3px 8px rgba(120,90,60,.3));--mc-bgan:mc-bob 3.2s ease-in-out infinite'],
    vadimdarya:      ['note', ROUND + '--mc-bg:#0d0b09;--mc-fg:#c9a84c;--mc-halo:#0d0b09;--mc-ring:inset 0 0 0 1px #c9a84c,inset 0 0 0 4px #0d0b09,inset 0 0 0 5px rgba(201,168,76,.5);--mc-f:drop-shadow(0 4px 9px rgba(0,0,0,.5));--mc-an:mc-glow 2.8s ease-in-out infinite']
  };
  SKINS.family = SKINS.game;

  /* Шаблон узнаём по адресу: /invite/<id>/…; корень /invite/ — «Средиземноморье». ?mc=<id> — для проверки вида. */
  function skinId() {
    var q = /[?&]mc=([\w-]+)/.exec(window.location.search);
    var m = /\/invite\/([^\/]+)\//.exec(window.location.pathname);
    var id = q ? q[1] : m ? m[1] : 'mediterranean';
    return SKINS[id] ? id : 'default';
  }

  var CSS =
    '.wc-music-btn{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:9999;' +
    'width:var(--mc-w,42px);height:var(--mc-h,42px);display:flex;align-items:center;justify-content:center;padding:0;border:0;' +
    'background:none;color:var(--mc-fg);cursor:pointer;filter:var(--mc-f);-webkit-tap-highlight-color:transparent;' +
    'transition:transform .2s ease,opacity .25s ease}' +
    '.wc-music-btn::before{content:"";position:absolute;inset:-5px}' +                       // зона нажатия ≥ 44 px
    '.wc-music-btn:hover{transform:scale(1.07)}.wc-music-btn:active{transform:scale(.94)}' +
    '.wc-music-btn:focus-visible{outline:2px solid var(--mc-fg);outline-offset:3px}' +
    '.wc-music-btn .mc-bg{position:absolute;inset:0;background:var(--mc-bg);border-radius:var(--mc-r,50%);box-shadow:var(--mc-ring,none);' +
    'transform:rotate(var(--mc-rot,0deg));animation:var(--mc-bgan,none)}' +
    '.wc-music-btn svg{position:relative;width:var(--mc-gs,20px);height:var(--mc-gs,20px);padding-bottom:var(--mc-gp,0);overflow:visible;fill:none;' +
    'stroke:currentColor;stroke-width:var(--mc-sw,1.7);stroke-linecap:round;stroke-linejoin:round}' +
    '.wc-music-btn .mc-h{fill:var(--mc-hd,currentColor)}' +
    '.wc-music-btn .mc-slash{stroke:currentColor;stroke-width:1.9;stroke-dasharray:26;stroke-dashoffset:0;transition:stroke-dashoffset .3s ease}' +
    '.wc-music-btn .mc-halo{stroke:var(--mc-halo);stroke-width:4}' +
    '.wc-music-btn[aria-pressed="true"] .mc-slash{stroke-dashoffset:26}' +
    '.wc-music-btn[aria-pressed="false"]{opacity:.82}' +
    '.wc-music-btn[aria-pressed="true"] svg{animation:var(--mc-an,none)}' +
    '.wc-music-btn.mc-hint::after{content:"";position:absolute;inset:0;border-radius:var(--mc-r,50%);pointer-events:none;' +
    'animation:mc-ping 1.8s ease-out 3}' +                                                  // три мягких волны: «здесь музыка»
    '@keyframes mc-ping{0%{box-shadow:0 0 0 0 var(--mc-fg);opacity:.45}100%{box-shadow:0 0 0 14px var(--mc-fg);opacity:0}}' +
    '@keyframes mc-beat{0%,100%{transform:scale(1)}18%{transform:scale(1.1)}36%{transform:scale(1)}54%{transform:scale(1.07)}}' +
    '@keyframes mc-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}' +
    '@keyframes mc-sway{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}' +
    '@keyframes mc-wiggle{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg) scale(1.06)}}' +
    '@keyframes mc-wobble{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}' +
    '@keyframes mc-spin{to{transform:rotate(360deg)}}' +
    '@keyframes mc-glow{0%,100%{opacity:1}50%{opacity:.62}}' +
    '@keyframes mc-flicker{0%,100%{transform:scale(1)}30%{transform:scale(1.05)}60%{transform:scale(.98)}}' +
    '@media (prefers-reduced-motion:reduce){.wc-music-btn .mc-bg,.wc-music-btn svg{animation:none!important}.wc-music-btn.mc-hint::after{animation:none}}';

  function injectCss() {
    var id = skinId(), sk = SKINS[id];
    if (document.getElementById('wc-music-css')) return id;
    var st = document.createElement('style');
    st.id = 'wc-music-css';
    st.textContent = CSS + '.wc-music-btn{' + sk[1].replace(/clip-path:[^;]+;?$/, '') + '}' +
      (/clip-path:[^;]+;?$/.test(sk[1]) ? '.wc-music-btn .mc-bg{' + /clip-path:[^;]+;?$/.exec(sk[1])[0] + '}' : '');
    document.head.appendChild(st);
    return id;
  }

  function render() {
    if (!btn) return;
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute('aria-label', playing ? 'Выключить музыку' : 'Включить музыку');
    btn.title = playing ? 'Выключить музыку' : 'Включить музыку';
  }

  function build() {
    if (audio) return;

    audio = document.createElement('audio');
    audio.loop = true;
    audio.preload = 'none';
    audio.setAttribute('playsinline', '');
    document.body.appendChild(audio);
    audio.addEventListener('play',  function () {
      playing = true; render(); if (btn) btn.classList.remove('mc-hint');
      // Редактор: музыка сайта пошла — его прослушивание мелодий замолкает (не играть вместе)
      try { if (window.parent !== window) window.parent.postMessage({ type: 'wc:music', playing: true }, window.location.origin); } catch (e) {}
    });
    audio.addEventListener('pause', function () { playing = false; render(); });

    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wc-music-btn';
    var skin = injectCss();
    btn.innerHTML = '<span class="mc-bg"></span><svg viewBox="0 0 24 24" aria-hidden="true">' + GLYPH[SKINS[skin][0]] + SLASH + '</svg>';
    btn.classList.add('mc-hint');
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      armed = true;                            // ручное управление важнее автозапуска
      btn.classList.remove('mc-hint');
      if (audio.paused) play(); else audio.pause();
    });
    document.body.appendChild(btn);
    render();
  }

  function play() {
    if (!enabled || !audio || !audio.src) return;
    var p = audio.play();
    if (p && p.catch) p.catch(function () { /* браузер запретил автозапуск — ждём тап */ });
  }

  /* Автозапуск заблокирован во всех браузерах, пока не было жеста пользователя.
     Ловим первый тап/клавишу на странице и пробуем стартовать один раз. */
  function armAutoplay() {
    if (armed || EDITING) return;
    armed = true;
    var once = function (e) {
      // Касание самой кнопки — не автозапуск: иначе pointerdown включит музыку, а следующий за ним click её выключит
      if (btn && e && e.target && btn.contains(e.target)) return;
      document.removeEventListener('pointerdown', once);
      document.removeEventListener('keydown', once);
      if (audio && audio.paused) play();
    };
    document.addEventListener('pointerdown', once);
    document.addEventListener('keydown', once);
  }

  function teardown() {
    if (audio) { audio.pause(); audio.removeAttribute('src'); audio.remove(); }
    if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
    audio = null; btn = null; src = ''; playing = false;
  }

  /** Задать мелодию. Пустое значение — убрать плеер. */
  function set(url) {
    url = (url || '').trim();
    if (!url) { if (src) teardown(); return; }
    if (url === src && audio) return;
    build();
    btn.style.display = enabled ? 'flex' : 'none';
    src = url;
    audio.src = url;
    audio.load();
    render();
    if (!EDITING) { play(); armAutoplay(); }   // по умолчанию включена: пробуем сразу, иначе — с первого касания страницы
  }

  function setEnabled(value) {
    enabled = value !== false;
    if (!enabled && audio) audio.pause();
    if (btn) btn.style.display = enabled ? 'flex' : 'none';
  }
  window.WCMusic = { set: set, setEnabled: setEnabled, pause: function () { if (audio) audio.pause(); } };
})();
