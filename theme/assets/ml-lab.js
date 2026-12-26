/* ml-lab.js: the Lab's experiments, numbers only (no drawing, no page). Everything is computed here in the browser from
   small fixed data, so the same settings always give the same answer, on every device and from every shared link.

   MLX.lab.list()                 -> JSON [{id, title, ask, ...}] in teaching order
   MLX.lab.get(id)                -> JSON of one experiment: dials, challenges, words, limits, related exhibits
   MLX.lab.run(id, settings)      -> the result object (r.rows = [[label, text]], r.say = one plain sentence, plus raw numbers)
   MLX.lab.judge(id, challengeId) -> JSON {right, said}: the right option is read off the real run, never typed in
   MLX.lab.pack / unpack          -> settings to and from the short text in a link ("step-0.05_moves-60")

   Known answers are checked by tools/testing/lab_test.py (against numpy). Real model numbers: content/_labdata.json. */
(function () {
  'use strict';
  var G = typeof window !== 'undefined' ? window : globalThis;
  var MLX = G.MLX = G.MLX || {};
  function data() { return (G.MLC && G.MLC.lab) || {}; }

  /* ---------------------------------------------------------------- small helpers */
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function normal(rand) { return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()); }
  function pct(x, d) { return (100 * x).toFixed(d == null ? (x > 0 && x < 0.1 ? 1 : 0) : d) + '%'; }
  function num(x) { var a = Math.abs(x); return !isFinite(x) ? 'too big to show' : a >= 1e5 ? x.toExponential(1).replace('e+', ' x 10^') : a >= 100 ? Math.round(x).toLocaleString('en-GB') : a >= 1 ? x.toFixed(2) : a >= 0.001 || a === 0 ? x.toFixed(3) : 'under 0.001'; }
  /* inverse of the normal curve (Acklam's approximation, relative error under 1.2e-9) */
  function probit(p) {
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239],
      b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
      c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783],
      d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], q, r;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - 0.02425) return -probit(1 - p);
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }

  /* ================================================================ 1. descent: training is walking downhill */
  var LINE = (function () {
    var r = rng(7), x = [], y = [];
    for (var i = 0; i < 24; i++) { var v = 3 * i / 23; x.push(v); y.push(1.4 * v + 0.6 + 0.35 * normal(r)); }
    return { x: x, y: y, w: [-2, 5], b: [-3.5, 5], starts: { left: [-1.2, 4.2], right: [4.4, -2.4] },
      f: function (w, b, v) { return w * v + b; }, dw: function (w, b, v) { return v; }, db: function () { return 1; } };
  })();
  var WAVE = (function () {
    var r = rng(11), x = [], y = [];
    for (var i = 0; i < 40; i++) { var v = -3 + 6 * i / 39; x.push(v); y.push(Math.sin(2 * v + 0.4) + 0.1 * normal(r)); }
    return { x: x, y: y, w: [0.2, 5], b: [-2.6, 3.4], starts: { left: [1.35, -0.6], right: [3.6, 0.8] },
      f: function (w, b, v) { return Math.sin(w * v + b); }, dw: function (w, b, v) { return v * Math.cos(w * v + b); }, db: function (w, b, v) { return Math.cos(w * v + b); } };
  })();
  function surf(s) { return s.surface === 'wave' ? WAVE : LINE; }
  function loss(S, w, b) { var t = 0; for (var i = 0; i < S.x.length; i++) { var e = S.f(w, b, S.x[i]) - S.y[i]; t += e * e; } return t / S.x.length; }
  function grad(S, w, b) {
    var gw = 0, gb = 0, n = S.x.length;
    for (var i = 0; i < n; i++) { var e = S.f(w, b, S.x[i]) - S.y[i]; gw += 2 * e * S.dw(w, b, S.x[i]) / n; gb += 2 * e * S.db(w, b, S.x[i]) / n; }
    return [gw, gb];
  }
  function best(S) {      // the lowest point: exact for the line (least squares), a fine search plus careful descent for the wave
    if (S._best) return S._best;
    var w, b, n = S.x.length;
    if (S === LINE) {
      var mx = 0, my = 0, xy = 0, xx = 0, i;
      for (i = 0; i < n; i++) { mx += S.x[i] / n; my += S.y[i] / n; }
      for (i = 0; i < n; i++) { xy += (S.x[i] - mx) * (S.y[i] - my); xx += (S.x[i] - mx) * (S.x[i] - mx); }
      w = xy / xx; b = my - w * mx;
    } else {
      var low = 1e9;
      for (var p = 0; p <= 120; p++) for (var q = 0; q <= 80; q++) { var ww = S.w[0] + (S.w[1] - S.w[0]) * p / 120, bb = S.b[0] + (S.b[1] - S.b[0]) * q / 80, L = loss(S, ww, bb); if (L < low) { low = L; w = ww; b = bb; } }
      for (var k = 0; k < 400; k++) { var g = grad(S, w, b); w -= 0.05 * g[0]; b -= 0.05 * g[1]; }
    }
    return (S._best = { w: w, b: b, loss: loss(S, w, b) });
  }
  /* the largest step that still settles on a bowl is 2 / (the steepest curvature): exact for the straight line */
  function limit() {
    var a = 0, c = 0, n = LINE.x.length; LINE.x.forEach(function (v) { a += 2 * v * v / n; c += 2 * v / n; });
    return 2 / ((a + 2) / 2 + Math.sqrt((a - 2) * (a - 2) / 4 + c * c));
  }
  function descent(s) {
    var S = surf(s), p = S.starts[s.start], w = p[0], b = p[1], vw = 0, vb = 0, path = [[w, b, loss(S, w, b)]], blew = false, low = best(S), near = -1;
    for (var i = 1; i <= s.moves; i++) {
      var g = grad(S, w, b);
      vw = s.push * vw - s.step * g[0]; vb = s.push * vb - s.step * g[1];
      w += vw; b += vb;
      var L = loss(S, w, b);
      path.push([w, b, L]);
      if (near < 0 && L < low.loss + 0.01) near = i;
      if (!isFinite(L) || L > 1e4 || Math.abs(w) > 60 || Math.abs(b) > 60) { blew = true; break; }
    }
    var end = path[path.length - 1], g2 = blew ? [9, 9] : grad(S, end[0], end[1]), flat = Math.hypot(g2[0], g2[1]) < 0.02;
    var state = blew ? 'blew' : end[2] < low.loss + 0.01 ? 'bottom' : flat ? 'stuck' : end[2] > path[0][2] ? 'worse' : 'walking';
    var word = { blew: 'It blew up', bottom: 'It reached the lowest point', stuck: 'It settled in the wrong valley', worse: 'It ended higher than it began', walking: 'It is still walking' }[state];
    return { path: path, state: state, near: near, best: low, end: end, limit: S === LINE && !s.push ? limit() : null,
      say: word + (state === 'blew' ? ' after ' + (path.length - 1) + ' moves: every move overshot by more than the last.' : state === 'bottom' ? ': within 0.01 of the best possible error after ' + near + ' moves.' : state === 'stuck' ? '. The ground is flat here, so it has no reason to leave, although a lower valley exists.' : state === 'worse' ? '. The moves are jumping over the valley.' : '. The error is ' + num(end[2]) + ' and the best possible is ' + num(low.loss) + '.'),
      rows: [['Result', word], ['Error at the end', num(end[2])], ['Best possible error', num(low.loss)], ['Moves to get there', near < 0 ? 'did not get there' : String(near)], ['Dials at the end', blew ? 'off the map' : 'w ' + end[0].toFixed(2) + ', b ' + end[1].toFixed(2)]] };
  }

  /* ================================================================ 2. threshold: one number decides who gets flagged */
  function threshold(s) {
    var N = 1000, P = Math.round(N * s.rare / 100), Q = N - P, d = +s.skill, pos = [], neg = [], i;
    function score(z) { return 100 / (1 + Math.exp(-1.5 * z)); }
    for (i = 0; i < P; i++) pos.push(score(probit((i + 0.5) / P) + d / 2));
    for (i = 0; i < Q; i++) neg.push(score(probit((i + 0.5) / Q) - d / 2));
    var tp = pos.filter(function (v) { return v >= s.line; }).length, fp = neg.filter(function (v) { return v >= s.line; }).length;
    var fn = P - tp, tn = Q - fp, prec = tp + fp ? tp / (tp + fp) : null, rec = tp / P, acc = (tp + tn) / N;
    return { pos: pos, neg: neg, tp: tp, fp: fp, fn: fn, tn: tn, precision: prec, recall: rec, accuracy: acc,
      say: (tp + fp ? tp + fp + ' payments were flagged and ' + tp + (tp === 1 ? ' was' : ' were') + ' really fraud.' : 'Nothing was flagged, so all ' + P + ' frauds got through.') + ' Overall it was right ' + pct(acc, 1) + ' of the time.',
      rows: [['Accuracy: right about everyone', pct(acc, 1)], ['Precision: flags that are right', prec == null ? 'no flags' : pct(prec)], ['Recall: frauds caught', pct(rec)], ['False alarms', String(fp)], ['Frauds missed', fn + ' of ' + P]] };
  }

  /* ================================================================ 3. overfitting: learning the noise */
  function cheb(x, d) { var t = [1, x]; for (var k = 2; k <= d; k++) t.push(2 * x * t[k - 1] - t[k - 2]); return t.slice(0, d + 1); }
  function lsq(A, y) {     // least squares by Householder QR (stable for the wiggly high-degree fits)
    var m = A.length, n = A[0].length, R = A.map(function (r) { return r.slice(); }), q = y.slice(), i, j, k;
    for (k = 0; k < n; k++) {
      var nr = 0; for (i = k; i < m; i++) nr += R[i][k] * R[i][k];
      nr = Math.sqrt(nr); if (nr < 1e-14) continue;
      var al = R[k][k] > 0 ? -nr : nr, v = []; for (i = k; i < m; i++) v.push(R[i][k]); v[0] -= al;
      var vv = v.reduce(function (a, c) { return a + c * c; }, 0); if (vv < 1e-30) continue;
      for (j = k; j < n; j++) { var t = 0; for (i = k; i < m; i++) t += v[i - k] * R[i][j]; t = 2 * t / vv; for (i = k; i < m; i++) R[i][j] -= t * v[i - k]; }
      var u = 0; for (i = k; i < m; i++) u += v[i - k] * q[i]; u = 2 * u / vv; for (i = k; i < m; i++) q[i] -= u * v[i - k];
    }
    var c = new Array(n).fill(0);
    for (k = n - 1; k >= 0; k--) { var z = q[k]; for (j = k + 1; j < n; j++) z -= R[k][j] * c[j]; c[k] = Math.abs(R[k][k]) < 1e-12 ? 0 : z / R[k][k]; }
    return c;
  }
  function truth(x) { return Math.sin(Math.PI * x); }
  function points(n, noise, seed) { var r = rng(seed), o = []; for (var i = 0; i < n; i++) { var x = seed === 21 && (i === 0 || i === n - 1) ? (i ? 1 : -1) : -1 + 2 * (i + 0.15 + 0.7 * r()) / n; o.push([x, truth(x) + noise * normal(r)]); } return o; }
  function overfit(s) {
    var tr = points(s.points, s.noise, 21), te = points(200, s.noise, 99), deg = Math.min(s.bends, s.points - 1);
    var c = lsq(tr.map(function (p) { return cheb(p[0], deg); }), tr.map(function (p) { return p[1]; }));
    function f(x) { var t = cheb(x, deg), v = 0; for (var i = 0; i < t.length; i++) v += t[i] * c[i]; return v; }
    function mse(set) { return set.reduce(function (a, p) { var e = f(p[0]) - p[1]; return a + e * e; }, 0) / set.length; }
    var a = mse(tr), b = mse(te), floor = s.noise * s.noise;
    var word = b > 3 * Math.max(a, 0.002) && b > 1.5 * floor + 0.01 ? 'over' : a > 1.8 * floor + 0.05 ? 'under' : 'good';
    var name = { over: 'It memorised the practice points', under: 'It is too stiff to follow the pattern', good: 'It found the pattern' }[word];
    return { train: tr, test: te, coef: c, f: f, practice: a, exam: b, state: word,
      say: name + '. Error on points it practised on: ' + num(a) + '. On 200 new points: ' + num(b) + '.',
      rows: [['Verdict', name], ['Error on practice points', num(a)], ['Error on new points', num(b)], ['Gap between the two', num(Math.max(0, b - a))], ['Error noise alone would cause', num(floor)]] };
  }

  /* ================================================================ 4. network: what the middle layer is for */
  function cloud(kind, n, seed) {
    var r = rng(seed), o = [];
    while (o.length < n) {
      var x = 2 * r() - 1, y = 2 * r() - 1, d = Math.hypot(x, y);
      if (kind === 'cross') { if (Math.abs(x) < 0.08 || Math.abs(y) < 0.08) continue; o.push([x, y, x * y > 0 ? 1 : 0]); }
      else if (kind === 'ring') { if (Math.abs(d - 0.6) < 0.06 || d > 1.05) continue; o.push([x, y, d < 0.6 ? 1 : 0]); }
      else { if (Math.abs(x + y) < 0.1) continue; o.push([x, y, x + y > 0 ? 1 : 0]); }
    }
    return o;
  }
  function sig(z) { return 1 / (1 + Math.exp(-z)); }
  function network(s) {
    var tr = cloud(s.pattern, 160, 5), te = cloud(s.pattern, 400, 17), H = s.units, bend = s.bend === 'yes', r = rng(s.luck === 'b' ? 8 : 3), zero = s.luck === 'zero';
    function init() { return zero ? 0 : 1.6 * r() - 0.8; }
    var nP = H ? 4 * H + 1 : 3, p = [], i, j, k;            // H units: [w1, w2, bias] each, then their output weights, then the output bias
    for (i = 0; i < nP; i++) p.push(init());
    if (!zero) p[nP - 1] = 0;
    function act(x, y) { var a = []; for (var u = 0; u < H; u++) { var z = p[3 * u] * x + p[3 * u + 1] * y + p[3 * u + 2]; a.push(bend ? Math.tanh(z) : z); } return a; }
    function out(x, y, a) { if (!H) return p[0] * x + p[1] * y + p[2]; a = a || act(x, y); var z = p[nP - 1]; for (var u = 0; u < H; u++) z += p[3 * H + u] * a[u]; return z; }
    var m = new Array(nP).fill(0), v = new Array(nP).fill(0), hist = [], lr = 0.05;
    for (k = 1; k <= s.rounds; k++) {                         // full batch, Adam (Kingma and Ba): beta 0.9 and 0.999, eps 1e-8
      var g = new Array(nP).fill(0), L = 0;
      for (i = 0; i < tr.length; i++) {
        var x = tr[i][0], y = tr[i][1], a = act(x, y), z = out(x, y, a), e = (sig(z) - tr[i][2]) / tr.length;
        L += (Math.max(z, 0) - z * tr[i][2] + Math.log(1 + Math.exp(-Math.abs(z)))) / tr.length;
        if (!H) { g[0] += e * x; g[1] += e * y; g[2] += e; continue; }
        g[nP - 1] += e;
        for (j = 0; j < H; j++) { g[3 * H + j] += e * a[j]; var back = e * p[3 * H + j] * (bend ? 1 - a[j] * a[j] : 1); g[3 * j] += back * x; g[3 * j + 1] += back * y; g[3 * j + 2] += back; }
      }
      hist.push(L);
      for (i = 0; i < nP; i++) { m[i] = 0.9 * m[i] + 0.1 * g[i]; v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i]; p[i] -= lr * (m[i] / (1 - Math.pow(0.9, k))) / (Math.sqrt(v[i] / (1 - Math.pow(0.999, k))) + 1e-8); }
    }
    function right(set) { return set.filter(function (q) { return (out(q[0], q[1]) > 0 ? 1 : 0) === q[2]; }).length / set.length; }
    var acc = right(te), twins = true;
    for (j = 1; j < H; j++) for (k = 0; k < 3; k++) if (Math.abs(p[3 * j + k] - p[k]) > 1e-9) twins = false;
    return { points: tr, params: p, units: H, act: act, out: function (x, y) { return sig(out(x, y)); }, accuracy: acc, hist: hist, twins: H > 1 && twins, grad: null,
      say: acc > 0.95 ? 'Solved: ' + pct(acc) + ' of 400 new points land on the right side.' : acc > 0.8 ? 'Partly: ' + pct(acc) + ' of 400 new points are right.' : 'It can\'t separate the two colours: ' + pct(acc) + ' right, and guessing gets about half.',
      rows: [['New points it gets right', pct(acc)], ['Numbers it can adjust', String(nP)], ['Units in the middle', String(H)], ['Loss at the end', num(hist[hist.length - 1])], ['Middle units', H < 2 ? 'none to compare' : twins ? 'all identical' : 'each different']] };
  }

  /* ================================================================ 5. meaning: words as places */
  function cosOf(W, i, j) { return i === j ? 1 : i > j ? W.cos[i][j] : W.cos[j][i]; }
  function meaning(s) {
    var W = data().words, i = W.words.indexOf(s.word); if (i < 0) i = 0;
    var D = +s.map, others = W.words.map(function (_, j) { return j; }).filter(function (j) { return j !== i; });
    var real = others.slice().sort(function (a, b) { return cosOf(W, i, b) - cosOf(W, i, a); }).slice(0, 5);
    function dist(j) { var t = 0; for (var k = 0; k < D; k++) t += Math.pow(W.pos[i][k] - W.pos[j][k], 2); return t; }
    var map = others.slice().sort(function (a, b) { return dist(a) - dist(b); }).slice(0, 5);
    var same = map.filter(function (j) { return real.indexOf(j) >= 0; }).length, kept = W.var.slice(0, D).reduce(function (a, b) { return a + b; }, 0);
    function nm(l) { return l.map(function (j) { return W.words[j]; }).join(', '); }
    return { index: i, real: real, map: map, same: same, kept: kept, cos: function (a, b) { return cosOf(W, W.words.indexOf(a), W.words.indexOf(b)); },
      say: 'The model\'s nearest word to "' + W.words[i] + '" is "' + W.words[real[0]] + '" (' + cosOf(W, i, real[0]).toFixed(2) + '). The map agrees on ' + same + ' of the 5 nearest.',
      rows: [['Nearest by all 384 numbers', nm(real)], ['Nearest on this map', nm(map)], ['Map agrees with the model on', same + ' of 5'], ['Differences the map keeps', pct(kept)]] };
  }

  /* ================================================================ 6. chance: how the next word gets picked */
  function chance(s) {
    var P = data().next.prompts.filter(function (p) { return p.id === s.text; })[0] || data().next.prompts[0], T = Math.max(0.05, s.heat), max = P.top[0][1];
    var items = P.top.map(function (t) { return { word: t[0], n: 1, p: Math.exp((t[1] - max) / T) }; }).concat(P.tail.map(function (t) { return { word: null, n: t[1], p: Math.exp((t[0] - max) / T) }; }));
    var Z = items.reduce(function (a, t) { return a + t.n * t.p; }, 0), left = s.keep / 100, kept = 0, sum = 0, tail = 0, i;
    items.forEach(function (t) {              // top-p: take words from the top until the shares add up to p (the one that crosses the line stays in)
      t.p /= Z; t.raw = t.p; var take = s.keep >= 100 ? t.n : 0;
      if (!take && left > 1e-12) { take = Math.min(t.n, Math.max(1, Math.ceil(left / t.p - 1e-9))); left -= take * t.p; }
      t.take = take; kept += take; sum += take * t.p;
    });
    items.forEach(function (t) { t.p = t.p / sum; if (!t.word) tail += t.take * t.p; });
    var r = rng(42), draws = [], seen = {}, rare = 0;
    for (i = 0; i < 100; i++) {
      var u = r(), k = 0, acc = 0;
      for (; k < items.length; k++) { acc += items[k].take * items[k].p; if (u < acc) break; }
      k = Math.min(k, items.length - 1); var w = items[k].word; draws.push(w); if (w) seen[w] = (seen[w] || 0) + 1; else rare++;
    }
    var topShare = items[0].take * items[0].p;
    return { items: items, kept: kept, vocab: P.vocab, top: topShare, tail: tail, draws: draws, seen: seen, rare: rare, text: P.text, different: Object.keys(seen).length,
      say: 'The likeliest next word, "' + P.top[0][0].trim() + '", has a ' + pct(topShare) + ' chance. ' + kept.toLocaleString('en-GB') + ' of ' + P.vocab.toLocaleString('en-GB') + ' tokens are in the draw.',
      rows: [['Chance of the likeliest word', pct(topShare)], ['Tokens still in the draw', kept.toLocaleString('en-GB')], ['Chance of a word outside the top 40', pct(tail)], ['Seen in 100 draws: top-40 words', String(Object.keys(seen).length)], ['Seen in 100 draws: rarer picks', String(rare)]] };
  }

  /* ================================================================ the experiments: dials, challenges and words */
  function range(k, label, min, max, step, def, unit, help) { return { k: k, type: 'range', label: label, min: min, max: max, step: step, def: def, unit: unit || '', help: help }; }
  function seg(k, label, options, def, help) { return { k: k, type: 'seg', label: label, options: options, def: def, help: help }; }
  var LAB = [
    { id: 'descent', run: descent, scene: '3d', icon: 'route', title: 'Walking downhill', ask: 'How does a model learn, and why does training blow up?', minutes: 4,
      line: 'Every point on this landscape is one setting of a tiny model with two dials. Height is how wrong it is. Learning means feeling the slope underfoot and stepping down, again and again.',
      dials: [range('step', 'Step size (learning rate)', 0.002, 0.3, 0.002, 0.1, '', 'How far to move for a given slope.'), range('moves', 'Moves', 5, 200, 5, 100, '', 'How many steps to take.'),
        seg('surface', 'The model', [['line', 'A straight line'], ['wave', 'A wave']], 'line', 'A line has one valley. Fitting a wave has several.'), seg('start', 'Start from', [['left', 'Here'], ['right', 'Over there']], 'left', 'Where the dials begin.'),
        range('push', 'Momentum', 0, 0.9, 0.1, 0, '', 'Keeps some of the last move, like a rolling ball. 0 is plain gradient descent.')],
      challenges: [
        { id: 'small', ask: 'Step size 0.1 gets there. Make the step 10 times smaller, 0.01, with the same 100 moves. What happens?', vs: {}, set: { step: 0.01 }, options: ['It gets there more precisely', 'It runs out of moves on the way', 'It blows up'],
          right: function (r) { return r.state === 'bottom' ? 0 : r.state === 'walking' ? 1 : 2; }, why: 'A small step is safe but slow. It heads the same way and simply has not arrived. A training run that looks bad may only be unfinished.' },
        { id: 'big', ask: 'Now go the other way: a step of 0.24, more than twice as big as 0.1. What happens?', vs: {}, set: { step: 0.24 }, options: ['It gets there in fewer moves', 'It gets there in more moves', 'It blows up'],
          right: function (r, a) { return r.state !== 'bottom' ? 2 : r.near < a.near ? 0 : 1; }, why: 'It zigzags across the valley, yet each swing is smaller than the last, so it still settles, and sooner. Bigger is often better, up to an edge.' },
        { id: 'edge', ask: 'A step of 0.24 worked. Nudge it to 0.28. What happens?', vs: { step: 0.24 }, set: { step: 0.28 }, options: ['A little faster again', 'About the same', 'It blows up'],
          right: function (r, a) { return r.state === 'blew' || r.state === 'worse' ? 2 : r.near < a.near ? 0 : 1; }, why: 'There is a hard edge. Past it, every swing lands higher than the last. For this landscape the edge can be worked out: 2 divided by the steepest curvature, about 0.26.' },
        { id: 'valley', ask: 'Switch to the wave model. Two walkers use the same step size and start in different places. Where do they end up?', vs: { surface: 'wave', moves: 200 }, set: { surface: 'wave', start: 'right', moves: 200 }, options: ['In the same valley', 'In different valleys', 'Both blow up'],
          right: function (r, a) { return r.state === 'blew' ? 2 : Math.abs(r.end[0] - a.end[0]) < 0.2 ? 0 : 1; }, why: 'Walking downhill only finds the valley you are standing in. Nothing in the slope tells the walker that a deeper one exists elsewhere.' }],
      words: [['Error (loss)', 'The average squared distance between the model\'s guesses and the 24 or 40 real points. Zero would be perfect.'], ['Slope (gradient)', 'Which way is uphill for each dial, and how steeply. The model moves the opposite way.'], ['Learning rate', 'The step size: the slope is multiplied by it to get the move.'], ['Momentum', 'Part of the previous move is added to the next one.']],
      limits: 'Simplified: this model has two dials so you can see it. Real networks have millions or billions, and flat saddles matter there more than separate valleys, so don\'t carry the picture of "stuck in a pit" over to them. They also use a random handful of examples per step, not all of them. The height shown is the square root of the error, so the valley floor stays visible.',
      source: ['Visualizing the Loss Landscape of Neural Nets (Li et al., 2018)', 'https://arxiv.org/abs/1712.09913'], exhibits: ['will-it-fit', 'browser-check'] },

    { id: 'network', run: network, scene: '3d', icon: 'layers', title: 'Inside a small network', ask: 'What does the middle of a neural network do?', minutes: 5,
      line: 'Two inputs, a few units in the middle, one answer. Each tile shows what that unit says for every possible input. Touch the first tile to send one input through and watch the units react.',
      dials: [seg('pattern', 'Points to separate', [['cross', 'Four corners'], ['ring', 'A ring'], ['half', 'Two halves']], 'cross', 'Orange points should score high, green points low.'), range('units', 'Units in the middle', 0, 6, 1, 4, '', '0 joins the inputs straight to the answer.'),
        seg('bend', 'Can units bend?', [['yes', 'Yes (tanh)'], ['no', 'No']], 'yes', 'The bend is called the activation function.'), seg('luck', 'Starting numbers', [['a', 'Random A'], ['b', 'Random B'], ['zero', 'All zero']], 'a', 'What the weights are before training.'), range('rounds', 'Training rounds', 10, 600, 10, 300, '', 'Each round looks at all 160 points once.')],
      challenges: [
        { id: 'none', ask: 'With 4 middle units it separates the four corners. Take the middle away completely. What happens?', vs: {}, set: { units: 0 }, options: ['Same score, fewer numbers', 'A bit worse, still good', 'It fails, close to guessing'],
          right: function (r) { return r.accuracy > 0.95 ? 0 : r.accuracy > 0.8 ? 1 : 2; }, why: 'Without a middle, the network can only draw one straight line. No straight line separates opposite corners, however long you train.' },
        { id: 'flat', ask: 'Put 4 units back, but don\'t let them bend. Does the middle layer help now?', vs: {}, set: { bend: 'no' }, options: ['Yes, four units are four units', 'Partly', 'No, it fails like before'],
          right: function (r) { return r.accuracy > 0.95 ? 0 : r.accuracy > 0.8 ? 1 : 2; }, why: 'Straight lines added to straight lines make another straight line. The bend is what makes extra layers worth having.' },
        { id: 'zero', ask: 'Units that bend, but every weight starts at zero. What does training do?', vs: {}, set: { luck: 'zero' }, options: ['It starts slower, then catches up', 'Nothing useful: the units never move', 'It learns better from a clean start'],
          right: function (r, a) { return r.accuracy >= a.accuracy ? 2 : r.accuracy > 0.8 ? 0 : 1; }, why: 'At zero every unit gets the same correction, here exactly none, so no unit can become different from its neighbour. That is why networks start from random numbers.' }],
      words: [['Unit (neuron)', 'Multiplies each input by a weight, adds a bias and bends the result.'], ['Weight', 'How strongly one number influences the next. Training only changes weights and biases.'], ['Activation', 'The number a unit gives out for one input. The tiles show it for every input at once.'], ['New points', 'The score uses 400 points the network never trained on.']],
      limits: 'Simplified: one middle layer and two inputs. The training is real (all 160 points per round, the Adam method, learning rate 0.05). In big networks single units rarely have such a clear job.',
      source: ['Learning representations by back-propagating errors (Rumelhart, Hinton and Williams, 1986)', 'https://www.nature.com/articles/323533a0'], exhibits: ['photo-sorter', 'object-counter', 'face-mesh'] },

    { id: 'overfit', run: overfit, scene: '2d', icon: 'wave', title: 'Memorising or learning', ask: 'Why does a model ace practice and fail on new data?', minutes: 4,
      line: 'The dots are measurements with some noise. The curve is the model. The dashed line is the real pattern, which the model never sees.',
      dials: [range('bends', 'Freedom to bend (degree)', 1, 14, 1, 4, '', '1 is a straight line, 14 can wiggle through 15 points.'), range('points', 'Practice points', 15, 120, 5, 15, '', 'How many examples the model learns from.'), range('noise', 'Noise in the data', 0, 0.5, 0.05, 0.25, '', 'How much each measurement is off at random.')],
      challenges: [
        { id: 'free', ask: 'Give the curve much more freedom, 14 instead of 4. What happens to the two errors?', vs: {}, set: { bends: 14 }, options: ['Both go down', 'Practice goes down, new points goes up', 'Both go up'],
          right: function (r, a) { return r.practice < a.practice ? (r.exam < a.exam ? 0 : 1) : 2; }, why: 'With that much freedom it goes through every practice dot, noise included, and swings wildly in between. A perfect practice score says nothing about new data.' },
        { id: 'more', ask: 'Keep the wild curve and give it 120 practice points instead of 15. What happens on new points?', vs: { bends: 14 }, set: { bends: 14, points: 120 }, options: ['It improves a lot', 'No change, the model is the same', 'It gets worse, more to memorise'],
          right: function (r, a) { return r.exam < a.exam * 0.7 ? 0 : r.exam > a.exam * 1.3 ? 2 : 1; }, why: 'With many points the noise averages out and the same flexible model has to follow the pattern. More data can cure overfitting without a smaller model.' },
        { id: 'clean', ask: 'Back to 15 points and freedom 14, but with no noise at all. The practice error is zero. Is it overfitting?', vs: { bends: 14 }, set: { bends: 14, noise: 0 }, options: ['Yes, zero error always means that', 'No, it does well on new points too'],
          right: function (r) { return r.exam < 0.01 ? 1 : 0; }, why: 'Zero practice error is not the sign to look for. The sign is a gap: doing much worse on new data than on practice data. Here there is no gap.' }],
      words: [['Practice points (training data)', 'What the model is fitted to.'], ['New points (validation data)', '200 measurements kept apart, used only to check.'], ['Overfitting', 'Doing much worse on new data than on practice data. How much is too much is a judgement.'], ['Degree', 'The highest power in the curve\'s formula. More means more bends.']],
      limits: 'Simplified: a curve with one input. The curve is fitted exactly, with no step-by-step training. Very large networks can fit their training data perfectly and still do well on new data, so "more freedom is always worse" is not a law.',
      source: ['Machine Learning Students Overfit to Overfitting (Valdenegro-Toro and Sabatelli, 2022)', 'https://arxiv.org/abs/2209.03032'], exhibits: ['judge-calibration', 'photo-sorter'] },

    { id: 'threshold', run: threshold, scene: '2d', icon: 'sliders', title: 'Where to draw the line', ask: 'If it is 99% accurate, is it any good?', minutes: 4,
      line: 'A detector gives each of 1,000 payments a suspicion score. You choose the line. Everything to its right gets flagged.',
      dials: [range('line', 'Flag at a score of', 0, 101, 1, 50, '', '101 means never flag anything.'), seg('rare', 'How common is fraud?', [[1, '1%'], [5, '5%'], [20, '20%'], [50, '50%']], 20, 'The share of payments that really are fraud.'), seg('skill', 'The detector', [[1, 'Weak'], [2, 'Good'], [3, 'Very good']], 2, 'How far apart the two groups score.')],
      challenges: [
        { id: 'lazy', ask: 'Fraud is 1% of payments. Replace the detector with one that never flags anything. How accurate is it?', vs: { rare: 1 }, set: { rare: 1, line: 101 }, options: ['About 1%', 'About 50%', '99%'],
          right: function (r) { return r.accuracy > 0.98 ? 2 : r.accuracy > 0.3 ? 1 : 0; }, why: 'It beats the working detector on accuracy and catches nobody. When the thing you look for is rare, accuracy mostly counts the easy cases.' },
        { id: 'rare', ask: 'The same detector, the same line. Fraud drops from 50% of payments to 1%. When it raises a flag, how often is it right?', vs: { rare: 50 }, set: { rare: 1 }, options: ['Just as often', 'A little less often', 'Mostly wrong'],
          right: function (r, a) { return r.precision < 0.4 ? 2 : r.precision < a.precision - 0.03 ? 1 : 0; }, why: 'The detector did not change, the world did. 990 honest payments produce far more false alarms than 10 frauds produce true ones. Always ask how common the thing is.' },
        { id: 'lower', ask: 'You want to catch more fraud, so you move the line from 50 to 20. What do you pay for it?', vs: {}, set: { line: 20 }, options: ['Nothing, it is just better', 'More false alarms', 'Fewer flags overall'],
          right: function (r, a) { return r.fp > a.fp ? 1 : r.tp + r.fp < a.tp + a.fp ? 2 : 0; }, why: 'Moving the line trades one mistake for the other. Which one costs more is a question for people, not for the model.' }],
      words: [['Accuracy', 'The share of all payments it got right, flagged or not.'], ['Precision', 'Of the flagged ones, how many were really fraud.'], ['Recall', 'Of the real frauds, how many were caught.'], ['Threshold', 'The line. Most detectors, including the ones in this collection, have one hidden inside.']],
      limits: 'Simplified: the scores are made up and evenly spread along two bell curves, so there is no luck in them. The score is a rating, not a chance of fraud.',
      source: ['Classification: thresholds and metrics (Google Machine Learning Crash Course)', 'https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall'], exhibits: ['judge-calibration', 'sound-alerts', 'object-counter'] },

    { id: 'meaning', run: meaning, scene: '3d', icon: 'globe', title: 'Words as places', ask: 'How can a computer tell that two words mean similar things?', minutes: 4,
      line: 'A small language model turned each word into 384 numbers. This map squeezes those into three. Orange lines go to the words the model itself finds nearest.',
      dials: [seg('word', 'Word', null, 'bank', 'Pick a word, or touch it on the map.'), seg('map', 'Map', [[3, '3D'], [2, 'Flat']], 3, 'How many directions the map keeps.')],
      challenges: [
        { id: 'opposites', ask: 'Cheap and expensive are opposites. How close does the model put them?', set: { word: 'cheap' }, options: ['As far apart as possible', 'Unrelated', 'Very close together'],
          right: function (r) { var c = r.cos('cheap', 'expensive'); return c > 0.6 ? 2 : c > 0.2 ? 1 : 0; }, why: 'They score 0.80, the closest word there is on this list. The model learned from words used in the same places, and opposites are. So a meaning search for "cheap hotels" can happily return expensive ones.' },
        { id: 'map', ask: 'Look up "hot". Are the 5 dots nearest to it on the map the 5 words the model finds nearest?', set: { word: 'hot' }, options: ['Yes, that is what the map shows', 'Most of them', 'Hardly any'],
          right: function (r) { return r.same === 5 ? 0 : r.same >= 3 ? 1 : 2; }, why: 'Squeezing 384 numbers into 3 keeps only about a fifth of the differences. A map like this is good for the big groups and bad for reading distances.' },
        { id: 'two', ask: 'Look up "bank". Which kind of bank does the model mean?', set: { word: 'bank' }, options: ['Only the money kind', 'Only the river kind', 'Both at once'],
          right: function (r) { var W = data().words.words, n = r.real.map(function (j) { return W[j]; }), m = n.indexOf('loan') >= 0, v = n.indexOf('river') >= 0; return m && v ? 2 : m ? 0 : 1; }, why: 'Loan and river are its two nearest words. Alone, a word gets one blended place. In a sentence the model uses the other words, which is why searching with a phrase works better than with one word.' }],
      words: [['Embedding', 'The list of numbers a model gives to a word, a sentence or a picture.'], ['Similarity', 'The cosine between two lists: 1 is the same direction, 0 is unrelated.'], ['Map (PCA)', 'The three directions in which these 48 words differ most.']],
      limits: 'Real numbers from all-MiniLM-L6-v2, computed once and saved here. This model was made for sentences, and single words are its hardest case. Another model would place them differently.',
      source: ['The model card of all-MiniLM-L6-v2', 'https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2'], exhibits: ['meaning-search', 'hybrid-search', 'inbox-sorter'] },

    { id: 'chance', run: chance, scene: '2d', icon: 'dice', title: 'Picking the next word', ask: 'Why does a chatbot answer differently each time?', minutes: 3,
      line: 'A language model gives every word in its vocabulary a score. Then one is drawn at random, weighted by the scores. These are real scores from GPT-2, a small model from 2019.',
      dials: [seg('text', 'The text so far', [['fact', 'The capital of France is'], ['story', 'Once upon a time there was a'], ['habit', 'I drink a cup of']], 'habit', 'What the model is asked to carry on.'), range('heat', 'Temperature', 0.1, 2, 0.1, 1, '', 'Below 1 sharpens the scores, above 1 flattens them.'), range('keep', 'Keep the top (top-p)', 10, 100, 5, 100, '%', 'Drop the unlikely words, keeping this share of the total chance.')],
      challenges: [
        { id: 'cold', ask: 'Turn the temperature down from 1 to 0.2. What happens to the 100 draws?', vs: {}, set: { heat: 0.2 }, options: ['Nearly always the same word', 'About the same mix', 'More variety'],
          right: function (r, a) { return r.top > 0.85 ? 0 : r.different + r.rare > a.different + a.rare ? 2 : 1; }, why: 'Dividing the scores by a small number stretches the gaps, so the favourite takes nearly all the chance. Low temperature means predictable. It does not mean correct.' },
        { id: 'hot', ask: 'Now turn it up to 2. Where do most picks come from?', vs: {}, set: { heat: 2 }, options: ['Still the top few words', 'Evenly from the top 40', 'Mostly from outside the top 40'],
          right: function (r) { return r.tail > 0.5 ? 2 : r.top > 0.1 ? 0 : 1; }, why: 'Each rare word stays unlikely, but there are more than 50,000 of them and together they win. That is when text turns to nonsense.' },
        { id: 'fact', ask: 'Ask GPT-2 to finish "The capital of France is" at a very low temperature, 0.1. What does it say?', vs: { text: 'fact' }, set: { text: 'fact', heat: 0.1 }, options: ['Paris', 'Something else', 'A random word'],
          right: function (r) { return r.items[0].word.trim() === 'Paris' && r.top > 0.5 ? 0 : r.top > 0.5 ? 1 : 2; }, why: 'Its favourite next word is "the", and Paris is only fifth. A low temperature makes a model repeat its favourite, right or wrong. It is a dial for variety, not for truth.' }],
      words: [['Token', 'A word or a piece of a word. GPT-2 knows 50,257 of them.'], ['Temperature', 'Every score is divided by it before the scores become chances.'], ['Top-p (nucleus sampling)', 'Only the likeliest words whose chances add up to p stay in the draw.']],
      limits: 'Real scores for three texts, saved here. The likeliest 40 words are exact and the rest are grouped, which moves no chance by more than 0.1 of a percentage point. One word is drawn, a chatbot repeats this for every word. Some hosted models no longer let you set these dials.',
      source: ['The Curious Case of Neural Text Degeneration, which introduced top-p (Holtzman et al., 2019)', 'https://arxiv.org/abs/1904.09751'], exhibits: ['reply-drafter', 'summarise', 'token-costs'] }
  ];
  function find(id) { for (var i = 0; i < LAB.length; i++) if (LAB[i].id === id) return LAB[i]; return null; }
  function dials(E) { E.dials.forEach(function (d) { if (d.k === 'word' && !d.options) d.options = data().words.words.map(function (w) { return [w, w]; }); }); return E.dials; }

  /* settings: only known dials, only allowed values (links come from strangers) */
  function clean(E, s) {
    var o = {}; s = s || {};
    dials(E).forEach(function (d) {
      var v = s[d.k];
      if (d.type === 'range') { v = parseFloat(v); o[d.k] = isFinite(v) ? +(d.min + Math.round((Math.min(d.max, Math.max(d.min, v)) - d.min) / d.step) * d.step).toFixed(4) : d.def; }
      else { var hit = d.options.filter(function (x) { return String(x[0]) === String(v); })[0]; o[d.k] = hit ? hit[0] : d.def; }
    });
    return o;
  }
  function pack(id, s) { var E = find(id), c = clean(E, s); return E.dials.filter(function (d) { return c[d.k] !== d.def; }).map(function (d) { return d.k + '-' + c[d.k]; }).join('_') || 'start'; }
  function unpack(id, t) { var o = {}; String(t || '').split('_').forEach(function (p) { var i = p.indexOf('-'); if (i > 0) o[p.slice(0, i)] = p.slice(i + 1); }); return clean(find(id), o); }
  function run(id, s) { var E = find(id), c = clean(E, s), r = E.run(c); r.settings = c; return r; }
  function challenge(E, cid) { return E.challenges.filter(function (c) { return c.id === cid; })[0]; }

  /* what this browser has guessed so far: {descent: {small: 1}} */
  function store() { try { return JSON.parse(localStorage.getItem('mlshowcase.lab') || '{}'); } catch (e) { return {}; } }
  function done(id) { return Object.keys(store()[id] || {}).filter(function (c) { return find(id) && challenge(find(id), c); }).length; }

  MLX.lab = {
    ids: LAB.map(function (e) { return e.id; }), find: find, run: run, clean: function (id, s) { return clean(find(id), s); }, pack: pack, unpack: unpack,
    limit: limit, line: LINE, wave: WAVE, loss: loss, best: best, surf: surf, dials: function (id) { return dials(find(id)); }, pct: pct, num: num,
    list: function () {
      return JSON.stringify(LAB.map(function (e, i) { var d = done(e.id); return { id: e.id, n: i + 1, title: e.title, ask: e.ask, icon: e.icon, minutes: e.minutes, total: e.challenges.length, done: d, href: '#lab/' + e.id,
        status: d >= e.challenges.length ? 'Done' : d ? d + ' of ' + e.challenges.length + ' guessed' : e.challenges.length + ' guesses, about ' + e.minutes + ' min' }; }));
    },
    get: function (id) {
      var E = find(id); if (!E) return 'null';
      var i = LAB.indexOf(E), g = store()[id] || {};
      function link(x) { return x ? { title: x.title, href: '#lab/' + x.id } : null; }
      return JSON.stringify({ id: id, n: i + 1, of: LAB.length, title: E.title, ask: E.ask, line: E.line, limits: E.limits, source: E.source, words: E.words.map(function (w) { return { term: w[0], text: w[1] }; }),
        challenges: E.challenges.map(function (c) { return { id: c.id, ask: c.ask, options: c.options, why: c.why, vs: c.vs ? pack(id, c.vs) : '', set: pack(id, c.set), guess: g[c.id] == null ? -1 : g[c.id] }; }), exhibits: E.exhibits, prev: link(LAB[i - 1]), next: link(LAB[i + 1]) });
    },
    judge: function (id, cid) {
      var E = find(id), c = challenge(E, cid), r = run(id, c.set), a = c.vs ? run(id, c.vs) : null;
      return JSON.stringify({ right: c.right(r, a), said: r.say });
    },
    guess: function (id, cid, n) { var s = store(); (s[id] = s[id] || {})[cid] = n; try { localStorage.setItem('mlshowcase.lab', JSON.stringify(s)); } catch (e) { /* storage off: progress just isn't kept */ } },
    progress: function () { var t = 0, d = 0; LAB.forEach(function (e) { t += e.challenges.length; d += done(e.id); }); return JSON.stringify({ total: t, done: d, experiments: LAB.filter(function (e) { return done(e.id) >= e.challenges.length; }).map(function (e) { return e.id; }) }); },
answers: function () { return JSON.stringify(store()); },
    merge: function (json) {           // guesses from the visitor's account; a guess already made here stays
      var s = store(), a = JSON.parse(json || '{}'); Object.keys(a).forEach(function (id) { if (!find(id)) return; s[id] = s[id] || {}; Object.keys(a[id]).forEach(function (c) { if (s[id][c] == null && challenge(find(id), c)) s[id][c] = a[id][c]; }); });
      try { localStorage.setItem('mlshowcase.lab', JSON.stringify(s)); } catch (e) { /* storage off */ }
    },
    forExhibit: function (x) { return LAB.filter(function (e) { return e.exhibits.indexOf(x) >= 0; }).map(function (e) { return e.id; }); }
  };
})();
