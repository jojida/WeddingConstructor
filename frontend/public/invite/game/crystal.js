/* ============================================================
   «Новый уровень» — своя заставка: объёмный кристалл (2.12.26).

   Просьба владельца: «анимацию сделай вращающимся по своей оси ромбом,
   и потом появление главной; важно, чтобы ромб был объёмный».

   Кристалл — настоящая 3D-форма с пропорциями кристаллов макета
   (assets/plumbob.webp, 145×300): вытянутый октаэдр, четыре грани сверху и
   четыре снизу. WebGL рисует его стеклом: луч из глаза входит в грань,
   преломляется, отражается от граней изнутри (как в огранённом камне) и
   окрашивается по длине пути, а сердцевина светится лаймово-жёлтым, как на
   картинке макета. Поэтому при повороте грани переходят одна в другую,
   внутри бегут блики, рёбра между гранями ловят свет. Без WebGL (или с
   программным, без видеокарты) — тот же кристалл на canvas 2D: те же грани
   и тот же свет, посчитанный для каждой грани.

   Ход у гостя (≈2,8 с): кристалл вращается посреди экрана на небе обложки —
   не меньше 1 с и, пока грузятся шрифты и фото пары, не дольше 4 с; потом,
   замедляясь, поднимается по середине (между мужем и женой на фото, а не над
   ними — просьба владельца 2.12.26) и раздваивается посередине между двумя
   кристаллами обложки; копии расходятся и встают на свои места ребром к
   гостю, как на картинке. Небо заставки тает, обложка собирается вокруг
   (hero-go в script.js), картинки кристаллов сменяют объёмные.
   Касание, колесо мыши или клавиша — сразу полёт. «Меньше движения» — без полёта:
   поворот на восьмую оборота и растворение. Редактор — тот же показ слоем
   на обложке по кнопке «▶ Посмотреть, как откроется» (../assets/intro-preview.js).

   API (script.js):
     WCCrystal.intro(el, opts) → ctl | null
       el    — .gm-intro (внутри .gm-intro__sky, холст добавляется сюда)
       opts  — mode: 'guest' | 'editor' | 'reduced' | 'still',
               ready: Promise (обложка готова), targets(): DOMRect мест,
               onFlight(), onLand(), onDone()
       ctl   — stop(), finish(), kind ('gl' | '2d'),
               pause(), seek(t) — кадры для проверок
   Проверки: window.__wcSoftwareGL — WebGL и программный (SwiftShader);
             window.__wcCrystalRate — замедление часов заставки.
   ============================================================ */
(function () {
  'use strict';
  if (window.WCCrystal) return;

  var PI = Math.PI;

  /* ---------- форма ---------- */
  var R = 0.48;                  // полуширина пояса при полувысоте 1: 144/300, как plumbob.webp
  var FRONT = -0.08;             // к гостю — ребро чуть левее середины, как на картинке
  var CAM = 5.5;                 // камера в 5,5 полувысоты: перспектива заметна, но мягкая
  var TILT = 0.15;               // пока вращается — чуть сверху (≈9°), на месте — прямо

  /* ---------- время, с ---------- */
  var APPEAR = 0.4;              // появление
  var MIN_SPIN = 1.05;           // вращение в центре — не меньше
  var MAX_WAIT = 4;              // …и не дольше, даже если фото ещё грузится
  var FLY = 1.45;                // подъём, раздвоение и посадка на места с замедлением
  var RISE_END = 0.6;            // доля полёта: подъём по середине к точке раздвоения
  var PART_AT = 0.36;            // …копии начинают расходиться чуть раньше, чем он кончится
  var SHRINK_END = 0.7;          // …и уменьшаются до размера кристаллов обложки
  var XFADE = 0.32;              // объёмные → картинки обложки
  var SPIN = 2 * PI * 0.85;      // рад/с: 0,85 оборота в секунду

  /* ---------- векторы ---------- */
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function nrm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function reflect(d, n) { return sub(d, mul(n, 2 * dot(n, d))); }
  function refract(d, n, eta) {
    var c = dot(n, d), k = 1 - eta * eta * (1 - c * c);
    return k < 0 ? null : sub(mul(d, eta), mul(n, eta * c + Math.sqrt(k)));
  }

  // cubic-bezier, как в CSS
  function bezier(p1x, p1y, p2x, p2y) {
    var cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
    var cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var t = x;
      for (var i = 0; i < 8; i++) {
        var e = ((ax * t + bx) * t + cx) * t - x, d = (3 * ax * t + 2 * bx) * t + cx;
        if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      return ((ay * t + by) * t + cy) * t;
    };
  }
  var EASE_RISE = bezier(0.45, 0, 0.2, 1);     // разгон с места и мягкий подход
  var EASE_PART = bezier(0.42, 0, 0.25, 1);    // копии расходятся и мягко садятся
  var EASE_IO = bezier(0.42, 0, 0.58, 1);
  var EASE_BACK = bezier(0.3, 1.45, 0.5, 1);

  /* ---------- сетка: 8 треугольников, у каждого — нормаль, плоскость,
     высоты к рёбрам (для полосок-фасок) и нормали соседей по рёбрам ---------- */
  var FACES = (function () {
    var top = [0, 1, 0], bot = [0, -1, 0], eq = [], k;
    for (k = 0; k < 4; k++) eq.push([R * Math.cos(k * PI / 2), 0, R * Math.sin(k * PI / 2)]);
    var list = [];
    function orient(f) {
      var n = cross(sub(f[1], f[0]), sub(f[2], f[0]));
      var c = mul(add(add(f[0], f[1]), f[2]), 1 / 3);
      return dot(n, c) < 0 ? [f[0], f[2], f[1]] : f;
    }
    for (k = 0; k < 4; k++) {
      list.push(orient([top, eq[k], eq[(k + 1) % 4]]));
      list.push(orient([bot, eq[k], eq[(k + 1) % 4]]));
    }
    var faces = list.map(function (v) {
      var n = nrm(cross(sub(v[1], v[0]), sub(v[2], v[0])));
      return { v: v, n: n, d: dot(n, v[0]) };     // v[0] — всегда вершина-острие
    });
    function same(p, q) { return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-6; }
    faces.forEach(function (f, fi) {
      f.nb = [0, 1, 2].map(function (i) {
        var p = f.v[(i + 1) % 3], q = f.v[(i + 2) % 3];
        for (var gi = 0; gi < faces.length; gi++) {
          if (gi === fi) continue;
          var g = faces[gi].v, hits = 0;
          for (var j = 0; j < 3; j++) if (same(g[j], p) || same(g[j], q)) hits++;
          if (hits === 2) return faces[gi].n;
        }
        return f.n;
      });
      f.h = [0, 1, 2].map(function (i) {
        var p = f.v[(i + 1) % 3], q = f.v[(i + 2) % 3], e = sub(q, p);
        return len(cross(e, sub(f.v[i], p))) / len(e);
      });
    });
    return faces;
  })();

  /* ---------- свет и стекло: одни числа для WebGL и для запасного canvas 2D ----------
     Внутри считается яркость света, дошедшего до глаза (луч преломился, отразился
     от граней изнутри, вышел наружу и «увидел» небо или лампу; по дороге гаснет).
     Цвет — по палитре кристаллов макета: темнее — густо-зелёный, ярче — изумрудный,
     лайм, жёлтый (как блики на plumbob.webp). Поверх — блики ламп на гранях. */
  var LOOK = {
    ior: 2.1,                     // преломление: много отражений внутри, как у камня
    f0: 0.05,                     // отражение «в лоб»
    sigma: 0.9,                   // свет гаснет по длине пути внутри
    core: 1.3, coreR: 7, coreY: 34,    // свечение сердцевины — узкой полосой по поясу
    gain: 1.28,                   // яркость → место в палитре
    refl: 1,                      // сила бликов на гранях
    edge: 0.85                    // фаски на рёбрах
  };
  // Палитра кристаллов макета: от тени к блику
  var RAMP = ['#021f0b', '#05612a', '#0b9a47', '#46b83d', '#a9d43a', '#ece52a', '#fff9c4'];
  var RAMP_AT = [0, 0.2, 0.45, 0.63, 0.78, 0.9, 1];
  var RAMP_LIN = RAMP.map(function (h) {
    return [1, 3, 5].map(function (i) { return Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2); });
  });
  // Вокруг — приглушённое небо и зелёная трава внизу; шесть тёплых ламп-«софтбоксов»:
  // они дают жёлтые вспышки внутри и блики на гранях, когда кристалл поворачивается
  var LIGHTS = [
    { dir: nrm([-0.55, 0.62, 0.56]), col: [4, 3.8, 2.2], lo: 0.82, hi: 0.95 },
    { dir: nrm([0.9, 0.3, -0.32]), col: [2.6, 2.8, 2.2], lo: 0.85, hi: 0.95 },
    { dir: nrm([0.25, -0.5, 0.83]), col: [2.4, 2.6, 0.6], lo: 0.7, hi: 0.92 },
    { dir: [0, 1, 0], col: [2.6, 2.6, 1.9], lo: 0.9, hi: 0.98 },
    { dir: nrm([-0.85, -0.1, -0.5]), col: [2.2, 2.4, 1.5], lo: 0.85, hi: 0.95 },
    { dir: nrm([0.6, 0, 0.8]), col: [2, 2.2, 1.2], lo: 0.9, hi: 0.97 }
  ];
  var SKY = { hi: [0.35, 0.42, 0.55], lo: [0.1, 0.16, 0.32], ground: [0.06, 0.22, 0.05] };
  var GLINT = { lo: 1.6, hi: 0.35, k: 3.2 };   // блик: доля конуса лампы (шире/уже) и сила
  var LUM = [0.3, 0.55, 0.15];

  // Лампы целиком — для света сквозь кристалл; их ядро, узкое и яркое, — для бликов
  // на гранях снаружи (широкое отражение ложилось бы на грань серой дымкой)
  function glintCone(L) { return [1 - (1 - L.hi) * GLINT.lo, 1 - (1 - L.hi) * GLINT.hi]; }
  function lampsJS(w, sharp) {
    var c = [0, 0, 0];
    for (var i = 0; i < LIGHTS.length; i++) {
      var L = LIGHTS[i], cone = sharp ? glintCone(L) : [L.lo, L.hi];
      var k = smooth(cone[0], cone[1], dot(w, L.dir)) * (sharp ? GLINT.k : 1);
      c = [c[0] + L.col[0] * k, c[1] + L.col[1] * k, c[2] + L.col[2] * k];
    }
    return c;
  }
  function skyJS(w) {
    var y = w[1];
    var c = lerp3(SKY.lo, SKY.hi, smooth(-0.05, 0.85, y));
    return add(lerp3(SKY.ground, c, smooth(-0.55, 0.05, y)), lampsJS(w));
  }
  function schlick(c) { var m = 1 - clamp(c, 0, 1); return LOOK.f0 + (1 - LOOK.f0) * m * m * m * m * m; }
  function rampJS(x) {
    var c = RAMP_LIN[0];
    for (var i = 1; i < RAMP_LIN.length; i++) c = lerp3(c, RAMP_LIN[i], smooth(RAMP_AT[i - 1], RAMP_AT[i], x));
    return c;
  }

  // Тот же расчёт, что во фрагментном шейдере, — для canvas 2D (по нескольку точек на грань)
  function shadeJS(p, n, eye, rot) {
    var toW = function (d) { return [rot[0] * d[0] + rot[1] * d[1] + rot[2] * d[2], rot[3] * d[0] + rot[4] * d[1] + rot[5] * d[2], rot[6] * d[0] + rot[7] * d[1] + rot[8] * d[2]]; };
    var v = nrm(sub(eye, p));
    var F = schlick(dot(n, v));
    var d = refract(mul(v, -1), n, 1 / LOOK.ior) || mul(v, -1);
    var T = 1, acc = 0, q = p.slice();
    for (var b = 0; b < 4; b++) {
      var tMin = 10, nj = [0, 1, 0];
      for (var i = 0; i < FACES.length; i++) {
        var dn = dot(d, FACES[i].n);
        if (dn > 1e-5) {
          var t = (FACES[i].d - dot(q, FACES[i].n)) / dn;
          if (t < tMin) { tMin = t; nj = FACES[i].n; }
        }
      }
      tMin = Math.max(tMin, 0);
      var m = add(q, mul(d, 0.5 * tMin));
      acc += T * LOOK.core * Math.exp(-(m[0] * m[0] + m[2] * m[2]) * LOOK.coreR - m[1] * m[1] * LOOK.coreY) * tMin;
      T *= Math.exp(-LOOK.sigma * tMin);
      q = add(q, mul(d, tMin));
      var o = refract(d, mul(nj, -1), LOOK.ior);
      if (o) {
        var fe = schlick(dot(o, nj));
        acc += T * (1 - fe) * dot(skyJS(toW(o)), LUM);
        T *= fe;
      }
      d = reflect(d, nj);
    }
    acc += T * dot(skyJS(toW(d)), LUM) * 0.5;
    var body = rampJS(1 - Math.exp(-acc * LOOK.gain));
    var refl = lampsJS(toW(reflect(mul(v, -1), n)), true);
    var col = [0, 1, 2].map(function (i) { return body[i] * (1 - F) + (1 - Math.exp(-refl[i] * F * LOOK.refl)); });
    return col.map(function (c) { return Math.pow(clamp(c, 0, 1), 1 / 2.2); });
  }

  /* ---------- поворот: мир = Rx(наклон) · Ry(угол) · модель ---------- */
  function rotation(angle, tilt) {
    var ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(tilt), st = Math.sin(tilt);
    // строки матрицы
    return [ca, 0, sa,
      st * sa, ct, -st * ca,
      -ct * sa, st, ct * ca];
  }

  /* ---------- WebGL ---------- */
  function g(x) { var s = String(+(+x).toFixed(5)); return /[.e]/.test(s) ? s : s + '.0'; }
  function g3(a) { return 'vec3(' + g(a[0]) + ',' + g(a[1]) + ',' + g(a[2]) + ')'; }

  var VS = [
    'attribute vec3 aPos, aNrm, aEdge, aNb0, aNb1, aNb2;',
    'uniform mat3 uRot;',
    'uniform vec2 uScale, uCenter;',
    'uniform float uCam;',
    'varying vec3 vPos, vNrm, vEdge, vNb0, vNb1, vNb2;',
    'void main() {',
    '  vPos = aPos; vNrm = aNrm; vEdge = aEdge; vNb0 = aNb0; vNb1 = aNb1; vNb2 = aNb2;',
    '  vec3 w = uRot * aPos;',
    '  float cw = uCam - w.z;',
    '  gl_Position = vec4(uScale * w.xy + uCenter * cw, 0.0, cw);',
    '}'
  ].join('\n');

  function fragmentSource() {
    var lights = LIGHTS.map(function (L) {
      return '  c += ' + g3(L.col) + ' * smoothstep(' + g(L.lo) + ', ' + g(L.hi) + ', dot(w, ' + g3(L.dir) + '));';
    }).join('\n');
    var glints = LIGHTS.map(function (L) {
      var cone = glintCone(L);
      return '  c += ' + g3(mul(L.col, GLINT.k)) + ' * smoothstep(' + g(cone[0]) + ', ' + g(cone[1]) + ', dot(w, ' + g3(L.dir) + '));';
    }).join('\n');
    var ramp = RAMP_LIN.slice(1).map(function (c, i) {
      return '  c = mix(c, ' + g3(c) + ', smoothstep(' + g(RAMP_AT[i]) + ', ' + g(RAMP_AT[i + 1]) + ', x));';
    }).join('\n');
    return [
      '#ifdef GL_FRAGMENT_PRECISION_HIGH',
      'precision highp float;',
      '#else',
      'precision mediump float;',
      '#endif',
      'uniform mat3 uRot;',
      'uniform vec3 uEye;',
      'uniform vec4 uPl[8];',
      'uniform float uEdgeW, uAlpha;',
      'varying vec3 vPos, vNrm, vEdge, vNb0, vNb1, vNb2;',
      'const float IOR = ' + g(LOOK.ior) + ';',
      'const float F0 = ' + g(LOOK.f0) + ';',
      'const vec3 LUM = ' + g3(LUM) + ';',
      'vec3 lamps(vec3 w) {',
      '  vec3 c = vec3(0.0);',
      lights,
      '  return c;',
      '}',
      'vec3 glint(vec3 w) {',
      '  vec3 c = vec3(0.0);',
      glints,
      '  return c;',
      '}',
      'vec3 sky(vec3 w) {',
      '  vec3 c = mix(' + g3(SKY.lo) + ', ' + g3(SKY.hi) + ', smoothstep(-0.05, 0.85, w.y));',
      '  return mix(' + g3(SKY.ground) + ', c, smoothstep(-0.55, 0.05, w.y)) + lamps(w);',
      '}',
      'vec3 ramp(float x) {',
      '  vec3 c = ' + g3(RAMP_LIN[0]) + ';',
      ramp,
      '  return c;',
      '}',
      'float schlick(float c) { float m = 1.0 - clamp(c, 0.0, 1.0); return F0 + (1.0 - F0) * m * m * m * m * m; }',
      // луч внутри: выход через ближайшую грань, часть света наружу, остальное — отражается внутрь
      'float inside(vec3 p, vec3 d) {',
      '  float T = 1.0, acc = 0.0;',
      '  for (int b = 0; b < 4; b++) {',
      '    float tMin = 10.0; vec3 nj = vec3(0.0, 1.0, 0.0);',
      '    for (int i = 0; i < 8; i++) {',
      '      float dn = dot(d, uPl[i].xyz);',
      '      if (dn > 1e-5) {',
      '        float t = (uPl[i].w - dot(p, uPl[i].xyz)) / dn;',
      '        if (t < tMin) { tMin = t; nj = uPl[i].xyz; }',
      '      }',
      '    }',
      '    tMin = max(tMin, 0.0);',
      '    vec3 m = p + d * (0.5 * tMin);',
      '    acc += T * ' + g(LOOK.core) + ' * exp(-dot(m.xz, m.xz) * ' + g(LOOK.coreR) + ' - m.y * m.y * ' + g(LOOK.coreY) + ') * tMin;',
      '    T *= exp(-' + g(LOOK.sigma) + ' * tMin);',
      '    p += d * tMin;',
      '    vec3 o = refract(d, -nj, IOR);',
      '    if (dot(o, o) > 0.0) {',
      '      float fe = schlick(dot(o, nj));',
      '      acc += T * (1.0 - fe) * dot(sky(uRot * o), LUM);',
      '      T *= fe;',
      '    }',
      '    d = reflect(d, nj);',
      '  }',
      '  return acc + T * dot(sky(uRot * d), LUM) * 0.5;',
      '}',
      // полоска-фаска вдоль ребра, если соседняя грань тоже видна (не на контуре)
      'float bevel(float e, vec3 nb, vec3 v) {',
      '  return (1.0 - smoothstep(uEdgeW * 0.4, uEdgeW, e)) * smoothstep(0.0, 0.25, dot(nb, v));',
      '}',
      'void main() {',
      '  vec3 n = normalize(vNrm);',
      '  vec3 v = normalize(uEye - vPos);',
      '  float F = schlick(dot(n, v));',
      '  vec3 body = ramp(1.0 - exp(-inside(vPos, refract(-v, n, 1.0 / IOR)) * ' + g(LOOK.gain) + '));',
      '  vec3 col = body * (1.0 - F) + (vec3(1.0) - exp(-glint(uRot * reflect(-v, n)) * (F * ' + g(LOOK.refl) + ')));',
      '  float b0 = bevel(vEdge.x, vNb0, v), b1 = bevel(vEdge.y, vNb1, v), b2 = bevel(vEdge.z, vNb2, v);',
      '  float bm = max(b0, max(b1, b2));',
      '  if (bm > 0.0) {',
      '    vec3 nb = b0 >= b1 && b0 >= b2 ? vNb0 : (b1 >= b2 ? vNb1 : vNb2);',
      '    vec3 bl = vec3(1.0) - exp(-glint(uRot * reflect(-v, normalize(n + nb))) * 0.25);',
      '    col = mix(col, max(bl, ' + g3(RAMP_LIN[4]) + '), bm * ' + g(LOOK.edge) + ');',
      '  }',
      '  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));',
      '  gl_FragColor = vec4(col * uAlpha, uAlpha);',
      '}'
    ].join('\n');
  }

  function shader(gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error('crystal shader: ' + gl.getShaderInfoLog(s));
    }
    return s;
  }

  function makeGL(canvas) {
    var attrs = { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, stencil: false };
    var gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
    if (!gl) return null;
    var lose = function () { var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
    // Программный WebGL (без видеокарты) дёргал бы кадры — тогда canvas 2D.
    // Chrome и Safari прячут имя в RENDERER («WebKit WebGL») — спрашиваем расширение
    var rend = String(gl.getParameter(gl.RENDERER) || '');
    if (/^webkit webgl$/i.test(rend)) {
      var dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) rend = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    }
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(rend) && !window.__wcSoftwareGL) { lose(); return null; }

    var prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, shader(gl, gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, shader(gl, gl.FRAGMENT_SHADER, fragmentSource()));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('crystal link: ' + gl.getProgramInfoLog(prog));
    } catch (err) {
      lose();
      if (window.console) console.warn(err);
      return null;
    }

    // 8 граней × 3 вершины: позиция, нормаль грани, расстояния до рёбер, нормали соседей
    var data = [];
    FACES.forEach(function (f) {
      for (var i = 0; i < 3; i++) {
        var e = [0, 0, 0]; e[i] = f.h[i];
        data.push.apply(data, f.v[i].concat(f.n, e, f.nb[0], f.nb[1], f.nb[2]));
      }
    });
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.useProgram(prog);
    ['aPos', 'aNrm', 'aEdge', 'aNb0', 'aNb1', 'aNb2'].forEach(function (name, i) {
      var loc = gl.getAttribLocation(prog, name);
      if (loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 18 * 4, i * 3 * 4);
    });
    var U = {};
    ['uRot', 'uScale', 'uCenter', 'uCam', 'uEye', 'uPl', 'uEdgeW', 'uAlpha'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    var planes = [];
    FACES.forEach(function (f) { planes.push(f.n[0], f.n[1], f.n[2], f.d); });
    gl.uniform4fv(U.uPl, new Float32Array(planes));
    gl.uniform1f(U.uCam, CAM);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);

    return {
      kind: 'gl',
      canvas: canvas,
      // fr: { w, h, dpr, alpha, items: [{ x, y, size, angle, tilt }] } — размеры в CSS px
      draw: function (fr) {
        if (gl.isContextLost()) return false;
        var W = Math.max(1, Math.round(fr.w * fr.dpr)), H = Math.max(1, Math.round(fr.h * fr.dpr));
        if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
        gl.viewport(0, 0, W, H);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (fr.alpha <= 0.001) return true;
        gl.uniform1f(U.uAlpha, clamp(fr.alpha, 0, 1));
        fr.items.forEach(function (s) {
          if (!(s.size > 0)) return;
          var m = rotation(s.angle, s.tilt);
          // uniformMatrix3fv — по столбцам
          gl.uniformMatrix3fv(U.uRot, false, new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]));
          gl.uniform3f(U.uEye, m[6] * CAM, m[7] * CAM, m[8] * CAM);
          var half = s.size / 2;
          gl.uniform2f(U.uScale, half * CAM / (fr.w / 2), half * CAM / (fr.h / 2));
          gl.uniform2f(U.uCenter, 2 * s.x / fr.w - 1, 1 - 2 * s.y / fr.h);
          gl.uniform1f(U.uEdgeW, 1.4 / half);
          gl.drawArrays(gl.TRIANGLES, 0, FACES.length * 3);
        });
        return !gl.isContextLost();
      },
      destroy: function () {
        try { gl.deleteBuffer(buf); gl.deleteProgram(prog); } catch (e) {}
        lose();
      }
    };
  }

  /* ---------- canvas 2D: те же грани, свет посчитан в трёх точках каждой ---------- */
  function make2D(canvas) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    var css = function (c) { return 'rgb(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ')'; };
    return {
      kind: '2d',
      canvas: canvas,
      draw: function (fr) {
        var W = Math.max(1, Math.round(fr.w * fr.dpr)), H = Math.max(1, Math.round(fr.h * fr.dpr));
        if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, W, H);
        if (fr.alpha <= 0.001) return true;
        ctx.setTransform(fr.dpr, 0, 0, fr.dpr, 0, 0);
        ctx.globalAlpha = clamp(fr.alpha, 0, 1);
        fr.items.forEach(function (s) { if (s.size > 0) crystal(s); });
        ctx.globalAlpha = 1;
        return true;
      },
      destroy: function () { canvas.width = canvas.height = 1; }
    };
    // Один кристалл: видимые грани с градиентом от острия к поясу, фаски на стыках
    function crystal(s) {
      var m = rotation(s.angle, s.tilt), half = s.size / 2;
      var eye = [m[6] * CAM, m[7] * CAM, m[8] * CAM];
      var proj = function (p) {
        var x = m[0] * p[0] + m[1] * p[1] + m[2] * p[2], y = m[3] * p[0] + m[4] * p[1] + m[5] * p[2], z = m[6] * p[0] + m[7] * p[1] + m[8] * p[2];
        var k = half * CAM / (CAM - z);
        return [s.x + x * k, s.y - y * k];
      };
      var front = FACES.map(function (f) { return dot(f.n, sub(eye, f.v[0])) > 0; });
      FACES.forEach(function (f, fi) {
        if (!front[fi]) return;
        var a = f.v[0], mid = mul(add(f.v[1], f.v[2]), 0.5);
        var q0 = lerp3(a, mid, 0.1), q1 = lerp3(a, mid, 0.55), q2 = lerp3(a, mid, 0.97);
        var p0 = proj(q0), p2 = proj(q2);
        var grad = ctx.createLinearGradient(p0[0], p0[1], p2[0], p2[1]);
        grad.addColorStop(0, css(shadeJS(q0, f.n, eye, m)));
        grad.addColorStop(0.5, css(shadeJS(q1, f.n, eye, m)));
        grad.addColorStop(1, css(shadeJS(q2, f.n, eye, m)));
        var v0 = proj(f.v[0]), v1 = proj(f.v[1]), v2 = proj(f.v[2]);
        ctx.beginPath();
        ctx.moveTo(v0[0], v0[1]); ctx.lineTo(v1[0], v1[1]); ctx.lineTo(v2[0], v2[1]);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        // стык со следующей видимой гранью — светлая фаска
        ctx.strokeStyle = 'rgba(255,255,225,.38)';
        ctx.lineWidth = 1.2;
        for (var i = 0; i < 3; i++) {
          var nb = f.nb[i], other = -1;
          for (var gi = 0; gi < FACES.length; gi++) if (FACES[gi].n === nb) other = gi;
          if (other < fi || !front[other]) continue;
          var e0 = proj(f.v[(i + 1) % 3]), e1 = proj(f.v[(i + 2) % 3]);
          ctx.beginPath(); ctx.moveTo(e0[0], e0[1]); ctx.lineTo(e1[0], e1[1]); ctx.stroke();
        }
      });
    }
  }

  function newCanvas() {
    var c = document.createElement('canvas');
    c.className = 'gm-intro__gl';
    c.setAttribute('aria-hidden', 'true');
    return c;
  }
  function renderer(prefer2D) {
    var r = null;
    if (!prefer2D) { try { r = makeGL(newCanvas()); } catch (e) { r = null; } }
    if (!r) { try { r = make2D(newCanvas()); } catch (e) { r = null; } }
    return r;
  }

  /* ---------- заставка ---------- */
  function intro(el, o) {
    o = o || {};
    if (!el) return null;
    var mode = o.mode || 'guest';
    var sky = el.querySelector('.gm-intro__sky');
    var r = renderer(false);
    if (!r) return null;
    el.appendChild(r.canvas);
    el.classList.add('gm-js');

    var S = {
      t: 0, raf: 0, last: 0, paused: false, stopped: false,
      phase: mode === 'still' ? 'still' : mode === 'reduced' ? 'calm' : 'spin',
      ready: mode !== 'guest', skip: false,
      t1: 0, th1: 0, span: 0, from: null, landAt: 0,
      a0: FRONT + PI / 4 - 0.35      // первая поза: две грани к гостю
    };
    if (mode === 'guest') {
      Promise.resolve(o.ready).then(function () { S.ready = true; }, function () { S.ready = true; });
      el.style.pointerEvents = 'auto';
    }

    function call(fn) { if (typeof fn === 'function') { try { fn(); } catch (e) { if (window.console) console.error(e); } } }

    // Размеры и центр: у гостя слой — весь экран; в редакторе — обложка
    // (кристалл — посреди видимой её части)
    function frameBox() {
      var b = el.getBoundingClientRect();
      var w = b.width || el.clientWidth || window.innerWidth, h = b.height || el.clientHeight || window.innerHeight;
      var top = Math.max(b.top, 0), bottom = Math.min(b.bottom, window.innerHeight || b.bottom);
      if (bottom - top < 40) { top = b.top; bottom = b.bottom; }
      var vis = bottom - top;
      var cy = (top + bottom) / 2 - b.top;
      var size = Math.min(vis * 0.44, w * 1.2);
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w * h * dpr * dpr > 6e6) dpr = Math.max(0.75, Math.sqrt(6e6 / (w * h)));
      return { left: b.left, top: b.top, w: w, h: h, cx: w / 2, cy: cy, size: size, dpr: dpr };
    }
    // Места кристаллов обложки (центр и высота) в координатах слоя
    function targetsIn(box) {
      var list = [], out = [];
      try { list = (o.targets && o.targets()) || []; } catch (e) { list = []; }
      for (var i = 0; i < list.length; i++) {
        var t = list[i];
        if (t && t.height) out.push({ x: t.left + t.width / 2 - box.left, y: t.top + t.height / 2 - box.top, size: t.height });
      }
      if (!out.length) out.push({ x: box.cx, y: box.cy - box.size * 0.2, size: box.size * 0.25 });
      return out;
    }

    function setSky(op) { if (sky) sky.style.opacity = String(clamp(op, 0, 1)); }
    // Свечение неба — за кристаллом (в редакторе он посреди видимой части обложки)
    function placeGlow() {
      if (!sky) return;
      var box = frameBox(), gs = Math.round(box.size * 1.9);
      // background-position в px — левый верхний угол пятна
      sky.style.setProperty('--gm-gx', Math.round(box.cx - gs / 2) + 'px');
      sky.style.setProperty('--gm-gy', Math.round(box.cy - gs / 2) + 'px');
      sky.style.setProperty('--gm-gs', gs + 'px');
    }
    placeGlow();
    window.addEventListener('resize', placeGlow);

    // Кадр в момент t: прозрачность и кристаллы (один, а после раздвоения — по
    // одному на каждое место кристалла обложки)
    function pose(box) {
      var t = S.t, fr = { w: box.w, h: box.h, dpr: box.dpr, alpha: 1, items: [] };
      var appear = smooth(0, APPEAR, t);
      var grow = 0.84 + 0.16 * EASE_BACK(clamp(t / APPEAR, 0, 1));
      var bob = -Math.sin(t * 2 * PI / 1.9) * 0.012 * box.size;
      if (S.phase === 'still') {
        fr.items.push({ x: box.cx, y: box.cy + bob, size: box.size, angle: S.a0 + t * 2 * PI * 0.18, tilt: TILT });
        fr.alpha = appear;
        return fr;
      }
      if (S.phase === 'calm') {        // «меньше движения»: восьмая оборота и растворение
        var k = EASE_IO(clamp(t / 1.0, 0, 1));
        fr.items.push({ x: box.cx, y: box.cy, size: box.size * 0.9, angle: FRONT - PI / 4 + (PI / 4) * k, tilt: TILT * 0.6 * (1 - k) });
        fr.alpha = appear;
        return fr;
      }
      if (S.phase === 'spin') {
        fr.items.push({ x: box.cx, y: box.cy + bob, size: box.size * grow, angle: S.a0 + SPIN * t, tilt: TILT });
        fr.alpha = appear;
        return fr;
      }
      // Полёт и посадка. Кристалл поднимается по середине экрана — между мужем и
      // женой на фото — и, уменьшаясь, раздваивается посередине между местами
      // кристаллов обложки; копии расходятся каждая на своё место. Вращение гаснет
      // к позе «ребром к гостю» ровно к посадке
      var s = S.phase === 'fly' ? clamp((t - S.t1) / FLY, 0, 1) : 1;
      var m0 = SPIN * FLY;
      var angle = S.th1 + m0 * (s * s * s - 2 * s * s + s) + S.span * (-2 * s * s * s + 3 * s * s);
      var tilt = TILT * (1 - EASE_IO(s));
      var to = targetsIn(box), f = S.from;
      var mx = 0, my = 0;
      to.forEach(function (p) { mx += p.x / to.length; my += p.y / to.length; });
      var rise = EASE_RISE(clamp(s / RISE_END, 0, 1));
      var part = EASE_PART(clamp((s - PART_AT) / (1 - PART_AT), 0, 1));
      var shrink = EASE_RISE(clamp(s / SHRINK_END, 0, 1));
      var cx = f.x + (mx - f.x) * rise, cy = f.y + (my - f.y) * rise + bob * (1 - rise);
      // копии — по очереди справа налево: левая (верхняя) рисуется поверх
      for (var i = to.length - 1; i >= 0; i--) {
        var p = to[i];
        fr.items.push({ x: cx + (p.x - mx) * part, y: cy + (p.y - my) * part, size: f.size + (p.size - f.size) * shrink, angle: angle, tilt: tilt });
      }
      if (S.phase === 'land') fr.alpha = 1 - smooth(0, XFADE, t - S.landAt);
      return fr;
    }

    function startFlight(box) {
      var cur = pose(box).items[0];
      // точка старта — без покачивания: оно продолжается и затухает в полёте
      S.from = { x: box.cx, y: box.cy, size: cur.size };
      S.th1 = cur.angle;
      S.t1 = S.t;
      var quarter = PI / 2, need = S.th1 + 0.5 * SPIN * FLY;
      var target = FRONT + Math.ceil((need - FRONT) / quarter) * quarter;
      S.span = target - S.th1;
      S.phase = 'fly';
      el.style.pointerEvents = 'none';
      call(o.onFlight);
    }

    function step(box) {
      if (S.phase === 'spin') {
        var go = S.t >= MAX_WAIT || (S.skip && S.t > 0.15) || (S.ready && S.t >= MIN_SPIN);
        if (go) startFlight(box);
      }
      if (S.phase === 'fly') {
        var s = (S.t - S.t1) / FLY;
        setSky(1 - smooth(0, 0.55, s));
        if (s >= 1) { S.phase = 'land'; S.landAt = S.t; setSky(0); call(o.onLand); }
      } else if (S.phase === 'land') {
        if (S.t - S.landAt >= XFADE) { finish(); return false; }
      } else if (S.phase === 'calm') {
        if (S.t >= 0.95 && !S.calmOut) { S.calmOut = true; call(o.onLand); }
        if (S.calmOut) el.style.opacity = String(1 - smooth(0.95, 1.45, S.t));
        if (S.t >= 1.45) { finish(); return false; }
      }
      return true;
    }

    function render() {
      var box = frameBox();
      if (!step(box)) return;
      var st = pose(box);
      if (!r.draw(st)) {                    // WebGL потерян — дальше рисует canvas 2D
        var old = r;
        var r2 = renderer(true);
        if (r2) {
          old.destroy();
          if (old.canvas.parentNode) old.canvas.parentNode.removeChild(old.canvas);
          r = r2; ctl.kind = r.kind;
          el.appendChild(r.canvas);
          r.draw(st);
        }
      }
    }

    function loop(now) {
      S.raf = 0;
      if (S.stopped) return;
      var dt = S.last ? (now - S.last) / 1000 : 0;
      S.last = now;
      if (!S.paused) {
        S.t += clamp(dt, 0, 0.05) * (window.__wcCrystalRate > 0 ? window.__wcCrystalRate : 1);
        render();
      }
      if (!S.stopped) S.raf = requestAnimationFrame(loop);
    }

    function cleanup() {
      S.stopped = true;
      if (S.raf) cancelAnimationFrame(S.raf);
      S.raf = 0;
      window.removeEventListener('resize', placeGlow);
      window.removeEventListener('wheel', onSkip);
      window.removeEventListener('touchmove', onSkip);
      window.removeEventListener('keydown', onSkip);
      el.removeEventListener('pointerdown', onSkip);
      try { r.destroy(); } catch (e) {}
      if (r.canvas.parentNode) r.canvas.parentNode.removeChild(r.canvas);
      el.style.pointerEvents = '';
      el.style.opacity = '';
      setSky(1);
      if (sky) sky.style.opacity = '';
    }

    function finish() {
      if (S.stopped) return;
      if (S.phase === 'spin' || S.phase === 'calm') {
        if (S.phase === 'spin') call(o.onFlight);
        if (!S.calmOut) call(o.onLand);
      } else if (S.phase === 'fly') call(o.onLand);
      cleanup();
      call(o.onDone);
    }

    // Гость коснулся, крутит колесо или жмёт клавишу — не держим его: сразу полёт.
    // (Не по событию scroll: его шлёт и восстановление прокрутки при перезагрузке)
    function onSkip() { if (S.phase === 'spin') S.skip = true; }
    if (mode === 'guest') {
      el.addEventListener('pointerdown', onSkip);
      window.addEventListener('wheel', onSkip, { passive: true });
      window.addEventListener('touchmove', onSkip, { passive: true });
      window.addEventListener('keydown', onSkip);
    }

    var ctl = {
      kind: r.kind,
      stop: cleanup,
      finish: finish,
      pause: function () { S.paused = true; },
      resume: function () { S.paused = false; S.last = 0; },
      seek: function (t) {               // для проверок: кадр в момент t (с шагом, чтобы пройти все фазы)
        S.paused = true;
        while (!S.stopped && S.t < t - 1e-9) { S.t = Math.min(t, S.t + 1 / 60); var box = frameBox(); if (!step(box)) return; }
        if (!S.stopped) render();
      },
      state: function () { return { t: S.t, phase: S.stopped ? 'done' : S.phase, kind: r.kind, flyAt: S.phase === 'spin' ? null : S.t1, landAt: S.landAt || null }; }
    };
    render();
    S.raf = requestAnimationFrame(loop);
    window.WCCrystal.last = ctl;          // для проверок
    return ctl;
  }

  // Для проверок и подбора вида: _renderer — отдельный кадр кристалла в заданной позе,
  // _look/_lights/_sky/_glint/_rampAt — числа света (менять до создания кадра)
  window.WCCrystal = { intro: intro, FRONT: FRONT, last: null, _renderer: renderer, _look: LOOK, _lights: LIGHTS, _sky: SKY, _glint: GLINT, _rampAt: RAMP_AT };
})();
