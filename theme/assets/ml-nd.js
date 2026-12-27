/* ml-nd.js: draws the Lab's experiments (numbers come from ml-lab.js) and carries the dials, the side-by-side table and
   the shareable link. Three experiments are 3D through ND.stage (nd-stage.js), three are flat charts on a canvas.

   MLX.labStage(el, id, setText, vsText, onChange) -> { show(setText, vsText), state(), destroy() }
     setText / vsText: settings as in a link ("step-0.28", "start" = the defaults, "" = nothing kept)
     onChange(setText, vsText): the visitor moved a dial, so the page can keep the address in step
   MLX.labHero(el) -> { destroy() }: the landing page's version of the first experiment (three step sizes, no dials)

   Every arc in the descent scene is one real move, every tile in the network is that unit's real output, and every line
   on the word map goes to a real nearest neighbour. */
(function () {
  'use strict';
  var MLX = window.MLX, h = MLX.h, LAB = MLX.lab, ND = window.ND;

  function css(el, name, fb) { return getComputedStyle(el).getPropertyValue(name).trim() || fb; }
  function pal(el) {
    return { ink: css(el, '--c-ink', '#17211d'), muted: css(el, '--c-muted', '#4e5a55'), line: css(el, '--c-line', '#d3dbd7'), surface: css(el, '--c-surface', '#fff'),
      bg: css(el, '--c-bg', '#f3f5f4'), brand: css(el, '--c-brand', '#0f6a55'), accent: css(el, '--c-accent', '#e2552d'), accentInk: css(el, '--c-accent-ink', '#b33e1a') };
  }
  function calm() { return ND ? ND.calm() : true; }
  function ease(t) { t = Math.max(0, Math.min(1, t)); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  /* ---------------------------------------------------------------- shared 3D pieces */
  function lights(ctx) {
    var T = ctx.THREE, s = ctx.scene;
    s.add(new T.HemisphereLight(0xffffff, 0x8a9a92, 1.5));
    var k = new T.DirectionalLight(0xfff4e6, 2.1); k.position.set(-4, 7, 5); s.add(k);
    var f = new T.DirectionalLight(0xdfeaff, 0.7); f.position.set(6, 3, 2); s.add(f);
    var r = new T.DirectionalLight(0xffffff, 0.6); r.position.set(0, 4, -7); s.add(r);
  }
  function blob(ctx, w, d, y) {        // a soft contact shadow, painted
    var T = ctx.THREE, c = document.createElement('canvas'), g; c.width = c.height = 128; g = c.getContext('2d');
    var r = g.createRadialGradient(64, 64, 8, 64, 64, 63); r.addColorStop(0, 'rgba(10,20,16,.42)'); r.addColorStop(0.6, 'rgba(10,20,16,.18)'); r.addColorStop(1, 'rgba(10,20,16,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    var m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; ctx.scene.add(m); return m;
  }
  /* turn the model by dragging sideways (up and down still scrolls the page) */
  function orbit(ctx, o) {
    var el = ctx.el, a = o.angle, to = a, down = null, moved = false, cam = ctx.camera, dist = o.dist;
    function place() { var r = Math.cos(o.tilt) * dist; cam.position.set(o.look[0] + Math.sin(a) * r, o.look[1] + Math.sin(o.tilt) * dist, o.look[2] + Math.cos(a) * r); cam.lookAt(o.look[0], o.look[1], o.look[2]); }
    function lim(v) { return o.max == null ? v : Math.max(o.angle0 - o.max, Math.min(o.angle0 + o.max, v)); }
    o.angle0 = o.angle;
    function dn(e) { if (e.target.closest('button,a,input,select')) return; down = [e.clientX, to]; moved = false; }
    function mv(e) { if (!down) return; var dx = e.clientX - down[0]; if (Math.abs(dx) > 4) moved = true; to = lim(down[1] - dx * 0.008); if (calm()) { a = to; place(); el.__nd && el.__nd.redraw(); } }
    function up() { down = null; }
    el.addEventListener('pointerdown', dn); window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    place();
    return { frame: function (dt) { if (Math.abs(to - a) > 0.0005) { a += (to - a) * Math.min(1, dt * 9); place(); } },
      turn: function (d) { to = lim(to + d); if (calm()) { a = to; place(); el.__nd && el.__nd.redraw(); } }, dragged: function () { return moved; },
      fit: function (w, hh) { var asp = w / hh; dist = o.dist * Math.max(1, (o.aspect || 1.5) / asp); place(); },
      dispose: function () { el.removeEventListener('pointerdown', dn); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); } };
  }
  function label(ctx, text, o) {       // words in the scene: a sprite that always faces the viewer
    var T = ctx.THREE, c = document.createElement('canvas'), g = c.getContext('2d'), px = 44, tex = new T.CanvasTexture(c), s;
    s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: !!(o && o.behind), depthWrite: false }));
    s.userData.set = function (t, color, plate) {
      var f = '600 ' + px + 'px "Instrument Sans", system-ui, sans-serif'; g.font = f;
      var w = Math.ceil(g.measureText(t).width) + 28; c.width = w; c.height = px + 24; g = c.getContext('2d'); g.font = f; g.textBaseline = 'middle';
      if (plate) { g.fillStyle = plate; g.beginPath(); if (g.roundRect) g.roundRect(0, 0, w, px + 24, 10); else g.rect(0, 0, w, px + 24); g.fill(); }
      g.fillStyle = color; g.fillText(t, 14, (px + 24) / 2 + 2);
      tex.dispose(); tex.needsUpdate = true; tex.colorSpace = T.SRGBColorSpace;
      var k = (o && o.size || 0.34) / (px + 24); s.scale.set(w * k, (px + 24) * k, 1);
    };
    s.userData.set(text, o && o.color || '#000', o && o.plate);
    s.renderOrder = 5;
    return s;
  }

  /* ================================================================ descent: the landscape */
  var W = 6.4, D = 5, HH = 2.5, N = 64;
  function relief(S) {                 // height at (w, b): square root of the error, scaled to the tallest point on the map
    if (S._top == null) { S._top = 0; for (var i = 0; i <= 24; i++) for (var j = 0; j <= 24; j++) S._top = Math.max(S._top, Math.sqrt(LAB.loss(S, S.w[0] + (S.w[1] - S.w[0]) * i / 24, S.b[0] + (S.b[1] - S.b[0]) * j / 24))); }
    return function (w, b) { return HH * Math.min(1.15, Math.sqrt(LAB.loss(S, w, b)) / S._top); };
  }
  function toX(S, w) { return ((w - S.w[0]) / (S.w[1] - S.w[0]) - 0.5) * W; }
  function toZ(S, b) { return (0.5 - (b - S.b[0]) / (S.b[1] - S.b[0])) * D; }
  function hops(S, path) {             // the moves as arcs in the scene; stops where a run leaves the map
    var hgt = relief(S), P = [], out = false;
    for (var i = 0; i < path.length; i++) {
      var w = path[i][0], b = path[i][1], inside = w >= S.w[0] && w <= S.w[1] && b >= S.b[0] && b <= S.b[1];
      if (!inside) {
        var p = path[i - 1], t = 1, k; for (k = 0; k < 24; k++) { t *= 0.85; var ww = p[0] + (w - p[0]) * t, bb = p[1] + (b - p[1]) * t; if (ww >= S.w[0] && ww <= S.w[1] && bb >= S.b[0] && bb <= S.b[1]) break; }
        var ex = p[0] + (w - p[0]) * t, eb = p[1] + (b - p[1]) * t; P.push([toX(S, ex) * 1.06, hgt(ex, eb) + 0.9, toZ(S, eb) * 1.06]); out = true; break;
      }
      P.push([toX(S, w), hgt(w, b) + 0.06, toZ(S, b)]);
    }
    return { pts: P, out: out };
  }
  function descentScene(ctx, first) {
    var T = ctx.THREE, C = { brand: ctx.color('--c-brand', '#0f6a55'), hi: ctx.color('--c-surface', '#fff'), line: ctx.color('--c-line', '#d3dbd7'), ink: ctx.color('--c-ink', '#17211d'), accent: ctx.color('--c-accent', '#e2552d'), deep: new T.Color('#17352d'), wall: new T.Color('#1c5546') };
    var root = new T.Group(), land = null, runs = new T.Group(), S = null, prog = 1, dur = 3, ball, live = null;
    ctx.scene.add(root); root.add(runs); lights(ctx); blob(ctx, W * 1.35, D * 1.45, -0.62);
    var orb = orbit(ctx, { angle: first.angle == null ? 0.62 : first.angle, tilt: 0.7, dist: first.dist || 12.6, look: [0, -0.2, 0], aspect: 1.5 });
    var edge = new T.Mesh(rounded(T, W + 0.5, D + 0.5, 0.18, 0.2), new T.MeshStandardMaterial({ color: C.deep, roughness: 0.55 })); edge.position.y = -0.42; root.add(edge);
    ball = new T.Mesh(new T.SphereGeometry(0.13, 28, 20), new T.MeshStandardMaterial({ color: C.accent, roughness: 0.28, metalness: 0.05 })); root.add(ball);
    function build(s) {
      S = s; if (land) { root.remove(land); land.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
      land = new T.Group(); root.add(land);
      var hgt = relief(S), n = ctx.small ? 48 : N, pos = [], col = [], idx = [], H = [], i, j, low = C.brand.clone(), c = new T.Color();
      for (j = 0; j <= n; j++) for (i = 0; i <= n; i++) {
        var w = S.w[0] + (S.w[1] - S.w[0]) * i / n, b = S.b[0] + (S.b[1] - S.b[0]) * j / n, y = hgt(w, b), t = y / HH;
        H.push(y); pos.push(toX(S, w), y, toZ(S, b));
        c.copy(low); if (t < 0.45) c.lerp(C.hi, Math.pow(t / 0.45, 0.8) * 0.72); else c.lerp(C.hi, 0.72).lerp(C.accent, (t - 0.45) * 0.55); col.push(c.r, c.g, c.b);
      }
      for (j = 0; j < n; j++) for (i = 0; i < n; i++) { var a = j * (n + 1) + i; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      land.add(new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: T.DoubleSide })));
      // the cut sides, like a model on a plinth
      var sp = [], sx = [], ring = []; for (i = 0; i <= n; i++) ring.push(i); for (j = 1; j <= n; j++) ring.push(j * (n + 1) + n); for (i = n - 1; i >= 0; i--) ring.push(n * (n + 1) + i); for (j = n - 1; j >= 0; j--) ring.push(j * (n + 1));
      ring.forEach(function (v, k) { sp.push(pos[3 * v], pos[3 * v + 1], pos[3 * v + 2], pos[3 * v], -0.3, pos[3 * v + 2]); if (k) { var q = 2 * k; sx.push(q - 2, q - 1, q, q, q - 1, q + 1); } });
      var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.setIndex(sx); sg.computeVertexNormals();
      land.add(new T.Mesh(sg, new T.MeshStandardMaterial({ color: C.wall, roughness: 0.9, side: T.DoubleSide })));
      // height lines
      var ln = []; for (var L = 1; L <= 11; L++) { var lv = HH * L / 12; for (j = 0; j < n; j++) for (i = 0; i < n; i++) contour(ln, pos, H, n, i, j, lv); }
      var lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(ln, 3));
      land.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.34 })));
      // a pin at the lowest point
      var bp = LAB.best(S), px = toX(S, bp.w), pz = toZ(S, bp.b), py = hgt(bp.w, bp.b), pin = new T.Group();
      var stem = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.9, 10), new T.MeshStandardMaterial({ color: C.ink })); stem.position.y = 0.45; pin.add(stem);
      var tag = label(ctx, MLX.tr ? MLX.tr('lowest') : 'lowest', { size: ctx.small ? 0.42 : 0.3, color: css(ctx.el, '--c-surface', '#fff'), plate: css(ctx.el, '--c-ink', '#17211d') }); tag.position.y = 1.02; pin.add(tag);
      pin.position.set(px, py, pz); land.add(pin);
    }
    function track(run, color, solid) {
      var K = hops(S, run.path), g = new T.Group(), P = K.pts, pts = [], v = [], i, k;
      for (i = 0; i < P.length; i++) {
        if (i) { var A = P[i - 1], B = P[i], len = Math.hypot(A[0] - B[0], A[2] - B[2]), up = Math.min(0.55, len * 0.22), m = len > 0.12 ? 8 : 1; for (k = 1; k <= m; k++) { var t = k / m; v.push(new T.Vector3(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + Math.sin(Math.PI * t) * up, A[2] + (B[2] - A[2]) * t)); } pts.push(v.length - 1); }
        else { v.push(new T.Vector3(P[0][0], P[0][1], P[0][2])); pts.push(0); }
      }
      if (v.length > 1) { var tube = new T.Mesh(new T.TubeGeometry(poly(T, v), Math.min(900, v.length * 2), solid ? 0.032 : 0.024, 6), new T.MeshStandardMaterial({ color: color, roughness: 0.5, transparent: !solid, opacity: solid ? 1 : 0.85 })); g.add(tube); g.userData.tube = tube; }
      var dots = new T.InstancedMesh(new T.SphereGeometry(solid ? 0.062 : 0.05, 12, 8), new T.MeshStandardMaterial({ color: color, roughness: 0.5 }), P.length), M = new T.Matrix4();
      P.forEach(function (p, q) { M.makeTranslation(p[0], p[1], p[2]); dots.setMatrixAt(q, M); }); g.add(dots); g.userData.dots = dots; g.userData.v = v; g.userData.stops = pts; g.userData.n = P.length;
      runs.add(g); return g;
    }
    function at(p) {
      if (!live) return; var u = live.userData, f = ease(p) * (u.v.length - 1), i = Math.floor(f), t = f - i, a = u.v[i], b = u.v[Math.min(i + 1, u.v.length - 1)];
      ball.position.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + 0.08, a.z + (b.z - a.z) * t);
      if (u.tube) { var ix = u.tube.geometry.index.count; u.tube.geometry.setDrawRange(0, p >= 1 ? ix : Math.floor(ix * f / Math.max(1, u.v.length - 1) / 36) * 36); }
      var c = 0; while (c < u.stops.length && u.stops[c] <= f + 0.001) c++; u.dots.count = c;
    }
    return {
      update: function (r, a, play) {
        var s = LAB.surf(r.settings); if (s !== S) build(s);
        while (runs.children.length) { var o = runs.children[0]; runs.remove(o); o.traverse(function (x) { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); }); }
        if (a && LAB.surf(a.settings) === S) track(a, C.ink, false);
        live = track(r, C.accent, true); dur = Math.min(5, 1 + r.path.length * 0.05); prog = play && !calm() ? 0 : 1; at(prog);
      },
      frame: function (t, dt) { orb.frame(dt); if (prog < 1) { prog = Math.min(1, prog + dt / dur); at(prog); } }, turn: orb.turn, resize: orb.fit, dispose: orb.dispose
    };
  }
  function poly(T, v) { var c = new T.CurvePath(); for (var i = 1; i < v.length; i++) c.add(new T.LineCurve3(v[i - 1], v[i])); c.getPointAt = function (u, o) { var f = u * (v.length - 1), i = Math.min(v.length - 2, Math.floor(f)); return (o || new T.Vector3()).copy(v[i]).lerp(v[i + 1], f - i); }; c.getPoint = c.getPointAt; c.getTangentAt = function (u, o) { var i = Math.min(v.length - 2, Math.floor(u * (v.length - 1))); var q = (o || new T.Vector3()).copy(v[i + 1]).sub(v[i]); return q.lengthSq() < 1e-14 ? q.set(1, 0, 0) : q.normalize(); }; c.getTangent = c.getTangentAt; return c; }
  function rounded(T, w, d, hgt, r) {
    var s = new T.Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    var g = new T.ExtrudeGeometry(s, { depth: hgt, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 6 }); g.rotateX(-Math.PI / 2); g.translate(0, -hgt / 2, 0); return g;
  }
  function contour(out, pos, H, n, i, j, lv) {      // marching squares: where the surface crosses this height inside one square
    var q = [j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i], hit = [];
    for (var k = 0; k < 4; k++) { var a = q[k], b = q[(k + 1) % 4]; if ((H[a] < lv) !== (H[b] < lv)) { var t = (lv - H[a]) / (H[b] - H[a]); hit.push([pos[3 * a] + (pos[3 * b] - pos[3 * a]) * t, lv + 0.012, pos[3 * a + 2] + (pos[3 * b + 2] - pos[3 * a + 2]) * t]); } }
    for (k = 0; k + 1 < hit.length; k += 2) out.push.apply(out, hit[k].concat(hit[k + 1]));
  }

  /* ================================================================ network: what each unit says */
  function networkScene(ctx, first) {
    var T = ctx.THREE, P = pal(ctx.el), C = { brand: ctx.color('--c-brand', '#0f6a55'), accent: ctx.color('--c-accent', '#e2552d'), mid: ctx.color('--c-surface', '#fff'), ink: ctx.color('--c-ink', '#17211d'), line: ctx.color('--c-line', '#d3dbd7') };
    var root = new T.Group(), run = null, probe = [0.55, 0.5], tiles = [], pulses = [], beat = 1; ctx.scene.add(root); lights(ctx); blob(ctx, 11.5, 2.6, -2.95);
    var sm = ctx.small, XO = sm ? 2.75 : 4.5, XI = sm ? 1.2 : 2.5, XE = XO - 1.2, LB = sm ? 1.6 : 1;
    var orb = orbit(ctx, { angle: sm ? 0.3 : 0.42, tilt: 0.16, dist: sm ? 13.4 : 12.6, look: [0, 0, 0], aspect: sm ? 1.18 : 1.95, max: 0.8 });
    function shade(ctx2, px, fn) {                  // fn(x, y) in -1..1 -> green, neutral, orange
      var im = ctx2.createImageData(px, px), a = C.brand.clone().convertLinearToSRGB(), b = C.accent.clone().convertLinearToSRGB(), m = C.mid.clone().convertLinearToSRGB();
      for (var j = 0; j < px; j++) for (var i = 0; i < px; i++) {
        var v = Math.max(-1, Math.min(1, fn(2 * (i + 0.5) / px - 1, 1 - 2 * (j + 0.5) / px))), e = v < 0 ? a : b, t = Math.pow(Math.abs(v), 0.8) * 0.92, k = 4 * (j * px + i);
        im.data[k] = 255 * (m.r + (e.r - m.r) * t); im.data[k + 1] = 255 * (m.g + (e.g - m.g) * t); im.data[k + 2] = 255 * (m.b + (e.b - m.b) * t); im.data[k + 3] = 255;
      }
      ctx2.putImageData(im, 0, 0);
    }
    function tile(size, x, y, fn, dots) {
      var g = new T.Group(), px = dots ? 160 : 72, c = document.createElement('canvas'); c.width = c.height = px; var q = c.getContext('2d'); shade(q, px, fn);
      if (dots) run.points.forEach(function (p) { q.beginPath(); q.arc((p[0] + 1) / 2 * px, (1 - p[1]) / 2 * px, 3.1, 0, 6.3); q.fillStyle = p[2] ? P.accent : P.brand; q.fill(); q.lineWidth = 1.1; q.strokeStyle = P.surface; q.stroke(); });
      var tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
      var back = new T.Mesh(rounded(T, size + 0.1, size + 0.1, 0.12, 0.07), new T.MeshStandardMaterial({ color: new T.Color('#17352d'), roughness: 0.5 })); back.rotation.x = Math.PI / 2; back.position.z = -0.12; g.add(back);
      var face = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map: tex })); g.add(face); face.userData.tile = true; ctx.pickables.push(face);
      var dot = new T.Mesh(new T.SphereGeometry(Math.max(0.05, size * 0.04), 16, 12), new T.MeshStandardMaterial({ color: C.ink, roughness: 0.3 })); g.add(dot);
      var rim = new T.Mesh(new T.TorusGeometry(Math.max(0.07, size * 0.055), Math.max(0.012, size * 0.01), 8, 28), new T.MeshBasicMaterial({ color: C.mid })); g.add(rim);
      g.position.set(x, y, 0); root.add(g); var o = { g: g, size: size, dot: dot, rim: rim }; tiles.push(o); return o;
    }
    function wire(a, b, w, big) {
      var t = Math.min(1, Math.abs(w) / big), curve = new T.CubicBezierCurve3(new T.Vector3(a[0], a[1], -0.05), new T.Vector3(a[0] + (b[0] - a[0]) * 0.45, a[1], -0.05), new T.Vector3(a[0] + (b[0] - a[0]) * 0.55, b[1], -0.05), new T.Vector3(b[0], b[1], -0.05));
      root.add(new T.Mesh(new T.TubeGeometry(curve, 28, 0.012 + 0.062 * t, 8), new T.MeshStandardMaterial({ color: w >= 0 ? C.accent : C.brand, roughness: 0.55, transparent: true, opacity: 0.35 + 0.6 * t })));
      var s = new T.Mesh(new T.SphereGeometry(0.07, 12, 10), new T.MeshStandardMaterial({ color: C.ink, roughness: 0.3 })); s.visible = false; root.add(s); pulses.push({ m: s, c: curve, late: a[0] > -0.9 });
    }
    function text(t, x, y, size, plate) { var s = label(ctx, t, { size: (size || 0.36) * LB, color: plate ? P.surface : P.ink, plate: plate ? P.ink : null }); s.position.set(x, y, 0.3); root.add(s); return s; }
    var shown = [];
    function build(r) {
      run = r; ctx.pickables.length = 0; tiles = []; pulses = []; shown = [];
      while (root.children.length) { var o = root.children[0]; root.remove(o); o.traverse(function (x) { if (x.geometry) x.geometry.dispose(); if (x.material) { if (x.material.map) x.material.map.dispose(); x.material.dispose(); } }); }
      var H = r.units, p = r.params, i, big = 0.001;
      for (i = 0; i < H; i++) big = Math.max(big, Math.abs(p[3 * i]), Math.abs(p[3 * i + 1])); var bigO = 0.001; for (i = 0; i < H; i++) bigO = Math.max(bigO, Math.abs(p[3 * H + i])); if (!H) big = Math.max(big, Math.abs(p[0]), Math.abs(p[1]));
      tile(2.3, -XO, 0, function () { return 0; }, true); tile(2.3, XO, 0, function (x, y) { return 2 * r.out(x, y) - 1; }, true);
      text(sm ? 'input' : 'one input = one place', -XO, 1.55); text('the answer', XO, 1.55);
      var ins = [[-XI, 0.75], [-XI, -0.75]]; ins.forEach(function (q, k) { var k1 = new T.Mesh(new T.SphereGeometry(0.15, 20, 14), new T.MeshStandardMaterial({ color: C.ink, roughness: 0.4 })); k1.position.set(q[0], q[1], 0); root.add(k1); text(k ? 'up' : 'across', q[0], q[1] + (k ? -0.4 : 0.4), 0.3); });
      var size = H ? Math.min(1.25, 5.3 / H - 0.24) : 0, gap = size + 0.24;
      for (i = 0; i < H; i++) (function (u) {
        var y = ((H - 1) / 2 - u) * gap; tile(size, 0, y, function (a, b) { var v = r.act(a, b)[u]; return r.settings.bend === 'yes' ? v : v / 3; });
        wire(ins[0], [-size / 2 - 0.05, y], p[3 * u], big); wire(ins[1], [-size / 2 - 0.05, y], p[3 * u + 1], big); wire([size / 2 + 0.05, y], [XE, 0], p[3 * H + u], bigO);
        shown.push(text('0', size / 2 + (sm ? 0.1 : 0.36), y + size * 0.3, sm ? 0.24 : 0.3, true));
      })(i);
      if (!H) { wire(ins[0], [XE, 0], p[0], big); wire(ins[1], [XE, 0], p[1], big); }
      shown.push(text('0', XO, -1.65, 0.42, true)); mark(probe[0], probe[1]);
    }
    function mark(x, y) {
      probe = [x, y]; tiles.forEach(function (t) { t.dot.position.set(x * t.size / 2, y * t.size / 2, 0.03); t.rim.position.set(x * t.size / 2, y * t.size / 2, 0.03); });
      var a = run.act(x, y); a.forEach(function (v, i) { shown[i].userData.set(v.toFixed(2).replace('-', '\u2212'), P.surface, P.ink); });
      shown[shown.length - 1].userData.set(Math.round(100 * run.out(x, y)) + '% orange', P.surface, P.ink); beat = calm() ? 1 : 0;
      if (first.onProbe) first.onProbe(a, run.out(x, y));
    }
    return {
      update: function (r) { build(r); }, probe: mark, point: function () { return run.points[Math.floor(Math.random() * run.points.length)]; },
      pick: function (o, hit) { if (!orb.dragged() && hit.uv) { mark(hit.uv.x * 2 - 1, hit.uv.y * 2 - 1); if (ctx.el.__nd) ctx.el.__nd.redraw(); } },
      frame: function (t, dt) {
        orb.frame(dt); if (beat < 1) { beat = Math.min(1, beat + dt / 1.3); }
        pulses.forEach(function (q) { var u = (beat - (q.late ? 0.5 : 0)) * 2; q.m.visible = beat < 1 && u > 0 && u < 1; if (q.m.visible) q.m.position.copy(q.c.getPoint(u)); });
      }, turn: orb.turn, resize: orb.fit, dispose: orb.dispose
    };
  }

  /* ================================================================ meaning: 48 words in space */
  var GROUP = [['#0f6a55', '#5cc6a6'], ['#b33e1a', '#ff9a73'], ['#2563a8', '#7fb4ee'], ['#8a6a00', '#e0bd4a'], ['#8b3d8f', '#dc9be0'], ['#4e5a55', '#b3c0ba']];
  function dark(el) { var m = css(el, '--c-bg', '#fff').match(/[0-9a-f]{2}/gi); return m ? parseInt(m[1], 16) < 110 : false; }
  function meaningScene(ctx, first) {
    var T = ctx.THREE, D3 = window.MLC.lab.words, P = pal(ctx.el), dk = dark(ctx.el) ? 1 : 0, root = new T.Group(), lines = new T.Group(), flat = 0, flatTo = 0, balls = [], cur = null, accent = ctx.color('--c-accent', '#e2552d');
    ctx.scene.add(root); root.add(lines); lights(ctx); var K = 5.6, wait = 0;
    var mid = [0, 1, 2].map(function (a) { var v = D3.pos.map(function (p) { return p[a]; }); return (Math.min.apply(null, v) + Math.max.apply(null, v)) / 2; });
    var orb = orbit(ctx, { angle: 0.5, tilt: 0.24, dist: 10.4, look: [0, 0, 0], aspect: 1.35 });
    D3.words.forEach(function (w, i) {
      var m = new T.Mesh(new T.SphereGeometry(0.1, 18, 14), new T.MeshStandardMaterial({ color: GROUP[D3.group[i]][dk], roughness: 0.4 })); m.userData.word = w; root.add(m); ctx.pickables.push(m);
      var s = label(ctx, w, { size: ctx.small ? 0.5 : 0.32, color: GROUP[D3.group[i]][dk] }); s.userData.word = w; root.add(s); ctx.pickables.push(s); balls.push({ m: m, s: s, i: i });
    });
    function pos(i) { var p = D3.pos[i]; return new T.Vector3((p[0] - mid[0]) * K, (p[1] - mid[1]) * K - 0.1, (p[2] - mid[2]) * K * (1 - flat)); }
    function place() {
      balls.forEach(function (b) { b.m.position.copy(pos(b.i)); b.s.position.copy(b.m.position); b.s.position.y += 0.26; });
      while (lines.children.length) { var o = lines.children[0]; lines.remove(o); o.geometry.dispose(); o.material.dispose(); }
      if (cur) cur.real.forEach(function (j, k) { lines.add(new T.Mesh(new T.TubeGeometry(new T.LineCurve3(pos(cur.index), pos(j)), 1, 0.034 - k * 0.004, 8), new T.MeshStandardMaterial({ color: accent, roughness: 0.5 }))); });
    }
    function tidy() {                 // words that would cover each other: the chosen word and its neighbours win, then the nearest
      var w = ctx.el.clientWidth, hh = ctx.el.clientHeight, cam = ctx.camera, k = hh / (2 * Math.tan(cam.fov * Math.PI / 360)), q = [], kept = []; cam.updateMatrixWorld();
      balls.forEach(function (b) { var d = b.s.position.distanceTo(cam.position), v = b.s.position.clone().project(cam), nb = cur ? cur.real.indexOf(b.i) : -1; q.push({ b: b, rank: b.i === cur.index ? -10 : nb >= 0 ? nb - 9 : d, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * hh, w: b.s.scale.x * k / d / 2, h: b.s.scale.y * k / d / 2.6 }); });
      q.sort(function (a, b) { return a.rank - b.rank; }).forEach(function (l) { var ok = (l.rank < 0 || !ctx.small) && kept.every(function (o) { return Math.abs(o.x - l.x) > o.w + l.w || Math.abs(o.y - l.y) > o.h + l.h; }); l.b.s.visible = ok; if (ok) kept.push(l); });
    }
    return {
      update: function (r, a, play) {
        cur = r; wait = 0; flatTo = r.settings.map === 2 ? 1 : 0; if (!play || calm()) flat = flatTo;
        balls.forEach(function (b) {
          var me = b.i === r.index, nb = r.real.indexOf(b.i) >= 0; b.m.scale.setScalar(me ? 1.9 : nb ? 1.35 : 1);
          b.s.material.opacity = me || nb ? 1 : 0.8; b.s.renderOrder = me ? 9 : nb ? 8 : 5;
          b.s.userData.set(D3.words[b.i], me ? P.surface : nb ? P.ink : GROUP[D3.group[b.i]][dk], me ? P.ink : nb ? P.surface : null);
        }); place();
      },
      pick: function (o) { if (!orb.dragged() && o.userData.word) first.onWord(o.userData.word); },
      frame: function (t, dt) { orb.frame(dt); wait -= dt; if (cur && (wait <= 0 || ctx.still)) { wait = 0.2; tidy(); } if (Math.abs(flat - flatTo) > 0.002) { flat += (flatTo - flat) * Math.min(1, dt * 5); if (Math.abs(flat - flatTo) <= 0.002) flat = flatTo; place(); } },
      turn: orb.turn, resize: orb.fit, dispose: orb.dispose
    };
  }

  /* ================================================================ flat charts */
  function canvasOf(host) {
    var c = h('canvas', { class: 'lab-canvas', 'aria-hidden': 'true' }); host.appendChild(c);
    return function () { var w = Math.max(200, host.clientWidth), hh = Math.max(200, host.clientHeight), d = Math.min(2, window.devicePixelRatio || 1); if (c.width !== Math.round(w * d) || c.height !== Math.round(hh * d)) { c.width = Math.round(w * d); c.height = Math.round(hh * d); } var g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, hh); g.lineJoin = 'round'; return { g: g, w: w, h: hh }; };
  }
  function font(g, size, weight) { g.font = (weight || 500) + ' ' + size + 'px "Instrument Sans", system-ui, sans-serif'; }
  function tag(g, text, x, y, ink, plate, align) { font(g, 13, 600); var w = g.measureText(text).width + 14; x = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x; g.fillStyle = plate; g.fillRect(x, y - 11, w, 22); g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(text, x + 7, y + 1); }

  function drawFit(q, P, r, a) {
    var g = q.g, L = 42, R = 14, Tp = 16, B = 34, X = function (x) { return L + (x + 1) / 2 * (q.w - L - R); }, lo = -2.1, hi = 2.1, Y = function (y) { return Tp + (hi - y) / (hi - lo) * (q.h - Tp - B); };
    g.strokeStyle = P.line; g.lineWidth = 1; font(g, 12); g.fillStyle = P.muted; g.textAlign = 'right'; g.textBaseline = 'middle';
    [-2, -1, 0, 1, 2].forEach(function (v) { g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(q.w - R, Y(v)); g.stroke(); g.fillText(String(v).replace('-', '\u2212'), L - 8, Y(v)); });
    g.textAlign = 'left'; g.fillText('input', L, q.h - 14);
    g.save(); g.beginPath(); g.rect(L, Tp, q.w - L - R, q.h - Tp - B); g.clip();
    g.fillStyle = P.muted; g.globalAlpha = 0.3; r.test.forEach(function (p) { g.beginPath(); g.arc(X(p[0]), Y(p[1]), 2.4, 0, 6.3); g.fill(); }); g.globalAlpha = 1;
    function curve(f, color, w, dash) { g.beginPath(); for (var i = 0; i <= 480; i++) { var x = -1 + i / 240, y = Math.max(-9, Math.min(9, f(x))); if (i) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); } g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); }
    curve(function (x) { return Math.sin(Math.PI * x); }, P.muted, 1.5, [6, 5]); if (a) curve(a.f, P.brand, 2.5); curve(r.f, P.accent, 3);
    r.train.forEach(function (p) { g.beginPath(); g.arc(X(p[0]), Y(p[1]), 4.6, 0, 6.3); g.fillStyle = P.ink; g.fill(); g.lineWidth = 1.5; g.strokeStyle = P.surface; g.stroke(); });
    g.restore();
  }
  function drawThreshold(q, P, r, a) {
    var g = q.g, rows = a ? [a, r] : [r], H = (q.h - 30) / rows.length;
    rows.forEach(function (o, k) {
      var top = k * H + 12, base = top + H - 34, L = 12, R = 12, bins = 40, w = (q.w - L - R) / bins, n = new Array(bins).fill(0), p = new Array(bins).fill(0), i;
      o.neg.forEach(function (v) { n[Math.min(bins - 1, Math.floor(v / 100 * bins))]++; }); o.pos.forEach(function (v) { p[Math.min(bins - 1, Math.floor(v / 100 * bins))]++; });
      var max = Math.max.apply(null, n.map(function (v, j) { return v + p[j]; })), sc = (H - 66) / max, cut = o.settings.line, X = function (v) { return L + v / 101 * (q.w - L - R); };
      if (cut <= 100) { g.fillStyle = P.accent; g.globalAlpha = 0.1; g.fillRect(X(cut), top + 12, q.w - R - X(cut), base - top - 12); g.globalAlpha = 1; }
      for (i = 0; i < bins; i++) { var x = L + i * w; g.fillStyle = P.brand; g.fillRect(x + 0.5, base - n[i] * sc, w - 1.5, n[i] * sc); g.fillStyle = P.accent; g.fillRect(x + 0.5, base - (n[i] + p[i]) * sc, w - 1.5, Math.max(p[i] ? 2 : 0, p[i] * sc)); }
      g.strokeStyle = P.ink; g.lineWidth = 1; g.beginPath(); g.moveTo(L, base + 0.5); g.lineTo(q.w - R, base + 0.5); g.stroke();
      g.lineWidth = 2.5; g.beginPath(); g.moveTo(X(cut), top + 2); g.lineTo(X(cut), base + 6); g.stroke();
      tag(g, cut > 100 ? 'nothing is flagged' : 'flagged from ' + cut, Math.min(q.w - R - 4, Math.max(X(cut) + 4, 160)), top + 6, P.surface, P.ink, X(cut) > q.w * 0.6 ? 'right' : 'left');
      font(g, 12); g.fillStyle = P.muted; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(rows.length > 1 ? (k ? 'This run' : 'Kept run') : 'low suspicion', L, base + 16); g.textAlign = 'right'; g.fillText('high suspicion', q.w - R, base + 16);
    });
  }
  function drawChance(q, P, r, a) {
    var g = q.g, n = q.h < 380 ? 9 : 11, list = r.items.slice(0, n - 1).map(function (t, i) { return { w: t.word.trim() || '(line break)', p: t.take * t.p, b: a && a.text === r.text ? a.items[i].take * a.items[i].p : null, hits: r.seen[t.word] || 0 }; });
    function other(o) { var s = 0; o.items.forEach(function (t, i) { if (i >= n - 1) s += t.take * t.p; }); return s; }
    list.push({ w: 'all the others', p: other(r), b: a && a.text === r.text ? other(a) : null, hits: 100 - list.reduce(function (s, t) { return s + t.hits; }, 0), rest: true });
    var L = 112, R = 108, H = (q.h - 34) / n, W2 = q.w - L - R; font(g, 12); g.fillStyle = P.muted; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('in 100 draws', q.w - 8, 14);
    list.forEach(function (t, i) {
      var y = 28 + i * H, bh = Math.min(20, H - 8); font(g, 14, 600); g.fillStyle = P.ink; g.textAlign = 'right'; g.fillText(t.w, L - 10, y + bh / 2 + 1);
      g.fillStyle = t.rest ? P.muted : P.accent; g.fillRect(L, y, Math.max(1.5, t.p * W2), bh);
      if (t.b != null) { g.strokeStyle = P.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(L + t.b * W2, y - 3); g.lineTo(L + t.b * W2, y + bh + 3); g.stroke(); }
      font(g, 13); g.fillStyle = P.ink; g.textAlign = 'left'; g.fillText(LAB.pct(t.p), L + Math.max(t.p, t.b || 0) * W2 + 8, y + bh / 2 + 1); g.textAlign = 'right'; g.fillText(String(t.hits), q.w - 8, y + bh / 2 + 1);
    });
  }
  var FLAT = { overfit: drawFit, threshold: drawThreshold, chance: drawChance }, SPACE = { descent: descentScene, network: networkScene, meaning: meaningScene };
  var CAMERA = { descent: { fov: 34 }, network: { fov: 30 }, meaning: { fov: 36 } };
  var KEY = {
    descent: [['accent', 'this run, one arc per move'], ['ink', 'kept run']], network: [['accent', 'positive, or an orange point'], ['brand', 'negative, or a green point']],
    overfit: [['accent', 'the model'], ['brand', 'kept run'], ['muted', 'dashed: the real pattern'], ['ink', 'practice points'], ['faint', 'new points']], threshold: [['accent', 'fraud'], ['brand', 'honest payments']],
    meaning: null, chance: [['accent', 'chance now'], ['ink', 'mark: kept run']]
  };

  /* the picture for one experiment, whatever its kind; redraws itself on resize and when the theme changes */
  function picture(host, id, opt) {
    var api = null, last = null, stage = null, paint = null, ro = null, dead = false;
    function mount() {
      if (SPACE[id]) {
        if (!ND) return;
        stage = ND.stage(host, { fov: CAMERA[id].fov, build: function (ctx) { api = SPACE[id](ctx, opt); if (last) api.update(last[0], last[1], last[2]); if (id === 'network' && opt.probe) api.probe(opt.probe[0], opt.probe[1]); return api; } });
      } else { paint = canvasOf(host); ro = new ResizeObserver(function () { draw(); }); ro.observe(host); }
    }
    function draw() { if (paint && last && !dead) FLAT[id](paint(), pal(host), last[0], last[1]); }
    function retint() { if (dead) return; if (SPACE[id]) { if (stage) stage.dispose(); api = null; if (last) last[2] = false; mount(); } else draw(); }
    var mo = new MutationObserver(function () { setTimeout(retint, 60); }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    var mq = matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', retint);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    mount();
    return { show: function (r, a, play) { last = [r, a, play]; if (api) { api.update(r, a, play); if (stage) stage.redraw(); } else draw(); }, turn: function (d) { if (api && api.turn) api.turn(d); },
      probe: function (p) { opt.probe = p; if (api) { api.probe(p[0], p[1]); stage.redraw(); } },
      destroy: function () { dead = true; mo.disconnect(); if (mq.removeEventListener) mq.removeEventListener('change', retint); if (ro) ro.disconnect(); if (stage) stage.dispose(); } };
  }

  function describe(id, s, all) {      // "step size 0.28" : the dials that differ from the defaults (or all that differ from the other run)
    var E = LAB.find(id), out = [];
    LAB.dials(id).forEach(function (d) { if (all ? all.indexOf(d.k) >= 0 : s[d.k] !== d.def) { var o = d.type === 'seg' ? d.options.filter(function (x) { return x[0] === s[d.k]; })[0][1] : s[d.k] + d.unit; out.push(d.label.replace(/ \(.*/, '') + ': ' + o); } });
    return out.join(', ') || 'Starting settings';
  }

  MLX.labStage = function (el, id, setText, vsText, onChange) {
    var E = LAB.find(id); el.textContent = '';
    if (!E) return { destroy: function () {}, show: function () {} };
    var cur = LAB.unpack(id, setText), kept = vsText ? LAB.unpack(id, vsText) : null, inputs = {}, timer = 0, three = !!SPACE[id];
    var scene = h('div', { class: 'lab-scene lab-' + id }), wrap = h('div', { class: 'lab-view', role: 'group', 'aria-label': E.title + ', the picture' }, [scene]);
    var tools = h('div', { class: 'lab-tools' }), key = h('div', { class: 'lab-key' }), say = h('p', { class: 'lab-say', role: 'status', 'aria-live': 'polite' }), table = h('div', { class: 'lab-table' });
    if (three) { scene.appendChild(h('div', { class: 'nd-still lab-still' }, [id === 'descent' ? h('img', { src: MLX.asset('lab-still.svg'), alt: '' }) : h('p', { text: 'The numbers below are the whole result. This picture needs WebGL.' })])); }
    var pic = picture(scene, id, { onWord: function (w) { inputs.word.set(w); cur.word = w; go(false, true); }, onProbe: null });
    if (three) {
      tools.appendChild(tool('Turn left', 'back', function () { pic.turn(-0.45); })); tools.appendChild(tool('Turn right', 'arrow', function () { pic.turn(0.45); }));
      if (id === 'descent') tools.appendChild(MLX.btn('Play again', 'play', '', function () { go(true); }));
      if (id === 'network') { var np = 0, tour = [[0.55, 0.5], [-0.55, 0.5], [-0.5, -0.55], [0.5, -0.5], [0, 0.1]]; tools.appendChild(MLX.btn('Send another input', 'play', '', function () { np = (np + 1) % tour.length; pic.probe(tour[np]); })); }
    }
    function tool(name, icon, fn) { return h('button', { type: 'button', class: 'dm-btn lab-turn', 'aria-label': name, title: name, onclick: fn }, [MLX.icon(icon)]); }
    if (KEY[id]) KEY[id].forEach(function (k) { key.appendChild(h('span', {}, [h('i', { class: 'k-' + k[0] }), document.createTextNode(k[1])])); });
    else window.MLC.lab.words.groups.forEach(function (n, i) { key.appendChild(h('span', {}, [h('i', { class: 'k-g' + i }), document.createTextNode(n)])); });

    /* dials */
    var dials = h('div', { class: 'lab-dials' });
    LAB.dials(id).forEach(function (d) {
      var hint = d.help ? h('small', { text: d.help }) : null, val = h('output', {}), field;
      if (d.type === 'range') {
        var r = h('input', { type: 'range', class: 'dm-range', min: String(d.min), max: String(d.max), step: String(d.step), 'aria-label': d.label });
        r.addEventListener('input', function () { cur[d.k] = +r.value; val.textContent = r.value + d.unit; clearTimeout(timer); timer = setTimeout(function () { go(false, true); }, 60); });
        r.addEventListener('change', function () { clearTimeout(timer); go(true, true); });
        inputs[d.k] = { set: function (v) { r.value = v; val.textContent = v + d.unit; } };
        field = h('label', { class: 'lab-dial' }, [h('span', { class: 'lab-dial-top' }, [h('b', { text: d.label }), val]), r, hint]);
      } else if (d.options.length > 6) {
        var s = h('select', { class: 'dm-input dm-select', 'aria-label': d.label }, d.options.map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
        s.addEventListener('change', function () { cur[d.k] = s.value; go(true, true); }); inputs[d.k] = { set: function (v) { s.value = v; } };
        field = h('label', { class: 'lab-dial' }, [h('b', { text: d.label }), s, hint]);
      } else {
        var g = MLX.seg(d.options, d.def, function (v) { cur[d.k] = v; go(true, true); }, d.label); inputs[d.k] = { set: function (v) { g.set(String(v)); } };
        field = h('div', { class: 'lab-dial' }, [h('b', { text: d.label }), g, hint]);
      }
      dials.appendChild(field);
    });

    var keepB = MLX.btn('Keep this run to compare', 'bookmark', '', function () { kept = kept ? null : LAB.clean(id, cur); go(false, true); });
    var linkB = MLX.btn('Copy a link to these settings', 'copy', '', function () {
      MLX.copy(location.origin + location.pathname + '#lab/' + id + '/' + LAB.pack(id, cur) + (kept ? '/' + LAB.pack(id, kept) : '')).then(function (ok) { st.set(ok ? 'Link copied. It opens this experiment with exactly these settings.' : 'Copying did not work here. The address bar has the same link.', ok ? 'ok' : 'err'); });
    });
    var resetB = MLX.btn('Reset', 'refresh', '', function () { cur = LAB.clean(id, {}); kept = null; go(true, true); });
    var more = h('details', { class: 'lab-more' }, [h('summary', { text: 'Turn the dials yourself' }), dials, h('div', { class: 'lab-acts' }, [keepB, linkB, resetB])]);
    var narrow = window.innerWidth < 620; more.open = !narrow;    // on a phone the questions come right after the picture
    if (narrow) { more.firstChild.textContent = 'The numbers and the dials'; more.insertBefore(table, dials); }
    el.appendChild(h('div', { class: 'lab' }, [wrap, h('div', { class: 'lab-bar' }, [key, tools]), say, narrow ? null : table, more]));
    var st = MLX.status(el.firstChild);

    function go(play, tell) {
      cur = LAB.clean(id, cur); var r = LAB.run(id, cur), a = kept ? LAB.run(id, kept) : null;
      Object.keys(inputs).forEach(function (k) { inputs[k].set(cur[k]); });
      pic.show(r, a, play); say.textContent = r.say;
      wrap.firstChild.setAttribute('role', 'img'); wrap.firstChild.setAttribute('aria-label', r.say);
      var diff = a ? Object.keys(cur).filter(function (k) { return cur[k] !== kept[k]; }) : null;
      table.textContent = '';
      var t = h('table', {}, [h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'What was measured' }), a ? h('th', { scope: 'col' }, [h('b', { text: 'Kept run' }), h('small', { text: describe(id, kept, diff.length ? diff : null) })]) : null, h('th', { scope: 'col' }, [h('b', { text: 'This run' }), h('small', { text: describe(id, cur, diff && diff.length ? diff : null) })])])]),
        h('tbody', {}, r.rows.map(function (row, i) { var same = a && a.rows[i][1] === row[1]; return h('tr', {}, [h('th', { scope: 'row', text: row[0] }), a ? h('td', { text: a.rows[i][1] }) : null, h('td', { class: a && !same ? 'diff' : '', text: row[1] })]); }))]);
      table.appendChild(t); keepB.lastChild.textContent = kept ? 'Stop comparing' : 'Keep this run to compare'; st.set('');
      if (tell && onChange) onChange(LAB.pack(id, cur), kept ? LAB.pack(id, kept) : '');
    }
    go(true);
    return { show: function (a, b) { cur = LAB.unpack(id, a); kept = b ? LAB.unpack(id, b) : null; go(true); }, state: function () { return JSON.stringify([LAB.pack(id, cur), kept ? LAB.pack(id, kept) : '']); },
      destroy: function () { clearTimeout(timer); pic.destroy(); el.textContent = ''; } };
  };

  /* the landing hero: one question, three real runs */
  MLX.labHero = function (el) {
    var scene = h('div', { class: 'lab-scene lab-hero-scene', role: 'img' }, [h('div', { class: 'nd-still lab-still' }, [h('img', { src: MLX.asset('lab-still.svg'), alt: '' })])]);
    var out = h('p', { class: 'lab-hero-say', role: 'status', 'aria-live': 'polite' }), RUN = { small: { step: 0.01 }, good: { step: 0.1 }, big: { step: 0.28 } };
    var pic = picture(scene, 'descent', { dist: 11.4 });
    var seg = MLX.seg([['small', 'Tiny steps'], ['good', 'Medium steps'], ['big', 'Giant steps']], 'good', show, 'Step size');
    el.textContent = ''; el.appendChild(scene);
    el.appendChild(h('div', { class: 'lab-hero-bar' }, [h('p', { class: 'lab-hero-ask', text: 'This is a model learning. Lower ground means fewer mistakes. Which step size gets it down?' }), seg, out]));
    function show(k, quiet) { var r = LAB.run('descent', RUN[k]); pic.show(r, null, true); scene.setAttribute('aria-label', r.say); out.textContent = r.say; if (!quiet) return; }
    show('good', true);
    return { destroy: function () { pic.destroy(); el.textContent = ''; } };
  };
})();
