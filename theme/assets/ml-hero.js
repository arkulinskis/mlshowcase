/* ml-hero.js: the landing hero, a museum specimen case that turns through exhibits. Each one shows a small drawing of
   what the model "sees" (face points, a voice becoming words, a photo losing its background, a receipt becoming a
   table, notes gathering by meaning). The case label slides in with the page's one authored motion; with reduced
   motion it only fades. MLX.heroCase(el) -> {destroy}. */
(function () {
  'use strict';
  var MLX = window.MLX = window.MLX || {};
  var SCENES = [
    { id: 'face-mesh', draw: face },
    { id: 'live-captions', draw: captions },
    { id: 'remove-background', draw: cutout },
    { id: 'receipt-reader', draw: receipt },
    { id: 'meaning-search', draw: meaning }
  ];
  function css(name, fb) { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fb; }
  function ease(t) { t = Math.max(0, Math.min(1, t)); return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); }

  function face(g, W, H, t, C) {
    var cx = W / 2, cy = H / 2 + 6, rx = W * 0.2, ry = H * 0.3, n = 0;
    g.fillStyle = C.soft; g.beginPath(); g.ellipse(cx, cy, rx * 1.18, ry * 1.12, 0, 0, 6.2832); g.fill();
    var show = ease(t / 1.6);
    for (var ring = 0; ring < 7; ring++) {
      var k = 1 - ring * 0.13, count = 22 - ring * 2;
      for (var i = 0; i < count; i++) {
        var a = i / count * 6.2832 + ring * 0.2, x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k * (a > 0 && a < 3.14 ? 1 : 0.96);
        n++; if (n / 120 > show) continue;
        g.fillStyle = C.brand; g.beginPath(); g.arc(x, y, 2.2, 0, 6.2832); g.fill();
      }
    }
    var blink = Math.abs(Math.sin(t * 1.3)) > 0.97 ? 0.15 : 1;
    [[-0.38, -0.12], [0.38, -0.12]].forEach(function (e) { g.strokeStyle = C.brand2; g.lineWidth = 2.5; g.beginPath(); g.ellipse(cx + e[0] * rx, cy + e[1] * ry, rx * 0.18, ry * 0.07 * blink, 0, 0, 6.2832); g.stroke(); });
    var smile = 0.5 + Math.sin(t * 1.1) * 0.5;
    g.strokeStyle = C.accent; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - rx * 0.36, cy + ry * 0.42); g.quadraticCurveTo(cx, cy + ry * (0.42 + smile * 0.22), cx + rx * 0.36, cy + ry * 0.42); g.stroke();
    return [['Smile', smile], ['Blink', 1 - blink], ['Points', show]];
  }
  function captions(g, W, H, t, C) {
    var words = 'pick up the dry cleaning on thursday after five'.split(' ');
    g.strokeStyle = C.brand; g.lineWidth = 2;
    var mid = H * 0.38;
    for (var x = 30; x < W - 30; x += 6) {
      var amp = (Math.sin(x * 0.05 + t * 6) * 0.5 + 0.5) * (Math.sin(x * 0.013 - t * 2) * 0.5 + 0.5) * 46;
      g.beginPath(); g.moveTo(x, mid - amp); g.lineTo(x, mid + amp); g.stroke();
    }
    var shown = Math.min(words.length, Math.floor(t * 2.6));
    g.font = '600 20px "Instrument Sans", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    var line = '', y = H * 0.72, x0 = 34;
    for (var i = 0; i < shown; i++) {
      var w = words[i] + ' ', wd = g.measureText(w).width;
      if (x0 + g.measureText(line + w).width > W - 30) { y += 28; line = ''; }
      g.fillStyle = i === shown - 1 ? C.accent : C.ink; g.fillText(w, x0 + g.measureText(line).width, y); line += w;
    }
    return [['Hearing', 0.6 + Math.sin(t * 4) * 0.3], ['Words', shown / words.length], ['Sure', 0.94]];
  }
  function cutout(g, W, H, t, C) {
    var p = ease((t - 0.6) / 1.5), sz = 16;
    for (var y = 20; y < H - 20; y += sz) for (var x = 30; x < W - 30; x += sz) {
      var on = ((x + y) / sz) % 2 < 1;
      g.fillStyle = p > 0.02 ? (on ? C.line : C.surface) : (y < H * 0.6 ? C.sky : C.grass);
      if (p > 0.02 && p < 1 && x > (W - 60) * p + 30) g.fillStyle = y < H * 0.6 ? C.sky : C.grass;
      g.fillRect(x, y, sz, sz);
    }
    var cx = W / 2, by = H - 20;
    g.fillStyle = C.accent; g.beginPath(); g.ellipse(cx, by - 64, 70, 66, 0, 3.14, 6.2832); g.fill();
    g.beginPath(); g.ellipse(cx - 40, by - 140, 26, 26, 0, 0, 6.2832); g.fill();
    g.beginPath(); g.moveTo(cx - 62, by - 160); g.lineTo(cx - 54, by - 190); g.lineTo(cx - 40, by - 164); g.moveTo(cx - 34, by - 164); g.lineTo(cx - 22, by - 190); g.lineTo(cx - 16, by - 158); g.fill();
    g.fillRect(cx - 70, by - 66, 140, 46);
    g.strokeStyle = C.accent; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + 66, by - 40); g.quadraticCurveTo(cx + 120, by - 60, cx + 96, by - 120); g.stroke();
    return [['Cat', 0.98], ['Background', 1 - p], ['Edges', p]];
  }
  function receipt(g, W, H, t, C) {
    var rows = [['OAT MILK', '1.85'], ['SOURDOUGH', '4.20'], ['EGGS 6', '2.95'], ['CHEDDAR', '3.40'], ['TOTAL', '12.40']];
    g.save(); g.translate(W * 0.28, H / 2); g.rotate(-0.06);
    g.fillStyle = C.paper; g.fillRect(-82, -128, 164, 256);
    g.fillStyle = C.ink; g.font = '600 11px "Courier New", monospace';
    rows.forEach(function (r, i) { g.textAlign = 'left'; g.fillText(r[0], -68, -92 + i * 30); g.textAlign = 'right'; g.fillText(r[1], 68, -92 + i * 30); });
    var scan = -128 + ((t * 120) % 256);
    g.fillStyle = C.accent; g.globalAlpha = 0.35; g.fillRect(-90, scan, 180, 6); g.globalAlpha = 1;
    g.restore();
    var shown = Math.min(rows.length, Math.floor(t * 2.2));
    g.font = '500 14px "Instrument Sans", sans-serif'; g.textBaseline = 'middle';
    for (var i = 0; i < shown; i++) {
      var y = H * 0.22 + i * 40;
      g.fillStyle = i === rows.length - 1 ? C.brandSoft : C.surface2; g.fillRect(W * 0.53, y - 15, W * 0.4, 30);
      g.fillStyle = C.ink; g.textAlign = 'left'; g.fillText(rows[i][0].toLowerCase(), W * 0.55, y); g.textAlign = 'right'; g.fillText(rows[i][1], W * 0.91, y);
    }
    return [['Read', Math.min(1, t / 2.3)], ['Rows', shown / rows.length], ['Adds up', shown === rows.length ? 1 : 0]];
  }
  function meaning(g, W, H, t, C) {
    var groups = [[0.27, 0.35, C.brand, 'recipes'], [0.72, 0.32, C.accent, 'travel'], [0.5, 0.74, C.brand2, 'home']];
    var p = ease((t - 0.4) / 2);
    for (var i = 0; i < 27; i++) {
      var gr = groups[i % 3], s1 = Math.sin(i * 12.9898) * 43758.5453, r1 = s1 - Math.floor(s1), s2 = Math.sin(i * 78.233) * 12345.678, r2 = s2 - Math.floor(s2);
      var sx = 40 + r1 * (W - 80), sy = 30 + r2 * (H - 60);
      var tx = gr[0] * W + Math.cos(i) * 34 * (1 + r1 * 0.4), ty = gr[1] * H + Math.sin(i * 1.7) * 28;
      g.fillStyle = gr[2]; g.beginPath(); g.arc(sx + (tx - sx) * p, sy + (ty - sy) * p, 6, 0, 6.2832); g.fill();
    }
    g.font = '600 13px "Instrument Sans", sans-serif'; g.textAlign = 'center'; g.globalAlpha = p;
    groups.forEach(function (gr) { g.fillStyle = C.ink; g.fillText(gr[3], gr[0] * W, gr[1] * H - 52); });
    g.globalAlpha = 1;
    return [['Recipes', p * 0.9], ['Travel', p * 0.8], ['Home', p * 0.85]];
  }

  MLX.heroCase = function (el) {
    var cat = window.MLC || { exhibits: [], halls: [] };
    function ex(id) { return cat.exhibits.filter(function (e) { return e.id === id; })[0] || { title: id, no: 0, hall: '', tagline: '' }; }
    function hallTitle(id) { var h = cat.halls.filter(function (x) { return x.id === id; })[0]; return h ? h.title : ''; }
    el.textContent = '';
    var h = MLX.h;
    var glass = h('div', { class: 'mx-case-glass' });
    var canvas = h('canvas', { width: 480, height: 330, class: 'mx-case-canvas', 'aria-hidden': 'true' });
    var meters = h('div', { class: 'mx-case-meters', 'aria-hidden': 'true' });
    glass.appendChild(canvas); glass.appendChild(meters);
    var label = h('a', { class: 'mx-case-label', href: '#collection' });
    var no = h('span', { class: 'mx-case-no' }), title = h('b', { class: 'mx-case-title' }), hall = h('span', { class: 'mx-case-hall' }), line = h('span', { class: 'mx-case-line' });
    label.appendChild(h('span', { class: 'mx-case-top' }, [no, hall])); label.appendChild(title); label.appendChild(line);
    var dots = h('div', { class: 'mx-case-dots', role: 'group', 'aria-label': 'Choose an exhibit' });
    el.appendChild(glass); el.appendChild(label); el.appendChild(dots);
    var g = canvas.getContext('2d'), at = 0, t0 = performance.now(), raf = 0, paused = false, C = null;
    var btns = SCENES.map(function (s, i) {
      var b = h('button', { type: 'button', 'aria-label': ex(s.id).title });
      b.addEventListener('click', function () { show(i); paused = true; });
      dots.appendChild(b); return b;
    });
    function colours() {
      C = { brand: css('--c-brand', '#0f6a55'), brand2: css('--c-brand', '#0f6a55'), accent: css('--c-accent', '#e2552d'), ink: css('--c-ink', '#17211d'),
        surface: css('--c-surface', '#fff'), surface2: css('--c-surface-2', '#e8ecea'), line: css('--c-line', '#d3dbd7'), soft: css('--c-brand-soft', '#e0eee9'),
        brandSoft: css('--c-brand-soft', '#e0eee9'), paper: '#fbfaf5', sky: css('--c-surface-2', '#e8ecea'), grass: css('--c-brand-soft', '#e0eee9') };
    }
    function show(i) {
      at = (i + SCENES.length) % SCENES.length; t0 = performance.now();
      var e = ex(SCENES[at].id);
      el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
      no.textContent = 'No. ' + (e.no < 10 ? '0' : '') + e.no; title.textContent = e.title; hall.textContent = hallTitle(e.hall); line.textContent = e.tagline || '';
      label.setAttribute('href', '#exhibit/' + e.id);
      btns.forEach(function (b, k) { b.classList.toggle('on', k === at); b.setAttribute('aria-pressed', String(k === at)); });
    }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      var t = (now - t0) / 1000;
      if (!paused && t > 5.2 && !MLX.reduced()) { show(at + 1); t = 0; }
      if (!C) colours();
      var W = canvas.width, H = canvas.height;
      g.clearRect(0, 0, W, H);
      var rows = SCENES[at].draw(g, W, H, MLX.reduced() ? 4 : t, C) || [];
      if (meters.childElementCount !== rows.length) { meters.textContent = ''; rows.forEach(function () { meters.appendChild(h('div', { class: 'mx-case-meter' }, [h('span', {}), h('i', {}, [h('i', {})])])); }); }
      rows.forEach(function (r, i) { var m = meters.children[i]; m.firstChild.textContent = r[0]; m.lastChild.firstChild.style.transform = 'scaleX(' + Math.max(0, Math.min(1, r[1])).toFixed(3) + ')'; });
    }
    var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
    var onTheme = function () { C = null; };
    if (mq && mq.addEventListener) mq.addEventListener('change', onTheme);
    var obs = new MutationObserver(onTheme); obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    el.addEventListener('pointerenter', function () { paused = true; });
    el.addEventListener('pointerleave', function () { paused = false; t0 = performance.now(); });
    show(0); raf = requestAnimationFrame(frame);
    return { destroy: function () { cancelAnimationFrame(raf); obs.disconnect(); if (mq && mq.removeEventListener) mq.removeEventListener('change', onTheme); } };
  };
})();
