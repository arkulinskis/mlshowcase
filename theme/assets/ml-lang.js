/* ml-lang.js: French. Loaded after ml-core.js and ml-more.js, before the engines and the pages.
   The language comes from the address (#fr/exhibit/translate, #en/...), then from what was chosen before in this browser,
   and is English otherwise: nothing is guessed. window.MLFR (theme/assets/ml-fr.js, made by tools/build_catalog.py from
   content/_fr.json, _fr_ui.json and _fr_runs.json) holds the French texts.
     - ten exhibits are fully French: their entries in MLC are replaced here, samples included
     - every other text on a page is swapped when it is an exact match in the French word list (or fits a pattern)
     - what has no French yet stays English and is marked lang="en" for screen readers
     MLX.lang           'en' or 'fr'
     MLX.tr(text)       the French for a text of the interface, or the same text
     MLX.setLang(l)     remember a choice (the page then reloads, see client_code/router.py) */
(function () {
  'use strict';
  var MLX = window.MLX, C = window.MLC, FR = window.MLFR || { ui: {}, exhibits: {}, cards: {}, halls: {}, depts: {}, keys: {}, values: {} };
  function stored() { try { return localStorage.getItem('mlshowcase.lang') || ''; } catch (e) { return ''; } }
  MLX.setLang = function (l) { try { localStorage.setItem('mlshowcase.lang', l); } catch (e) { /* storage off: the address still carries it */ } };
  MLX.hashLang = function () { var m = /^#!?\/?(fr|en)(\/|$)/.exec(location.hash); return m ? m[1] : ''; };
  var asked = MLX.hashLang();
  if (asked) MLX.setLang(asked);
  MLX.lang = asked || (stored() === 'fr' ? 'fr' : 'en');
  MLX.tr = function (t) { return t; };
  MLX.french = function (id) { return MLX.lang === 'fr' && !!FR.exhibits[id]; };
  if (MLX.lang !== 'fr') return;
  document.documentElement.lang = 'fr';

  /* ---------------------------------------------------------------- the texts of the catalogue */
  C.halls.forEach(function (h) { var x = FR.halls[h.id]; if (x) { h.title = x[0]; h.line = x[1]; } });
  C.exhibits.forEach(function (e) {
    var x = FR.exhibits[e.id], c = FR.cards[e.id];
    if (c) { e.title = c[0]; e.ask = c[1]; e.tagline = c[2]; }
    if (!x) return;
    ['title', 'ask', 'tagline', 'chore', 'before', 'after', 'story', 'size', 'tech', 'privacy', 'steps', 'uses', 'tips'].forEach(function (k) { e[k] = x[k]; });
    e.install.hardware = x.hardware; (e.install.steps || []).forEach(function (s, i) { s.t = x.install[i] || s.t; });
    var set = x.fail.set || e.fail.set; e.fail = x.fail; e.fail.set = set;
    e.est.unit = x.unit; e.cost.hw = x.hw; if (x.cost) Object.keys(x.cost).forEach(function (k) { e.cost[k] = x.cost[k]; });
    e.demo = e.demo || {}; if (x.label) e.demo.input_label = x.label;
    ['system', 'samples', 'docs'].forEach(function (k) { if (x[k]) e.demo[k] = x[k]; });
  });
  (C.more.depts || []).forEach(function (d) {
    var x = FR.depts[d.id]; if (!x) return;
    d.t = x[0]; d.line = x[1]; d.job = x[3];
    d.demos.forEach(function (m, i) { m[1] = x[2][i]; }); d.before.forEach(function (s, i) { s.t = x[4][i]; }); d.after.forEach(function (s, i) { s.t = x[5][i]; });
  });
  C.samples.notes_fr = FR.notes;
  MLX.WHO = { person: 'Une personne', model: 'Le modèle', rule: 'Une règle fixe' };

  /* ---------------------------------------------------------------- the interface */
  function num(s) { return s.replace(/,(?=\d{3})/g, '\u00a0').replace(/(\d)\.(\d)/g, '$1,$2'); }
  var UI = FR.ui, PAT = FR.patterns.map(function (p) { return [new RegExp('^' + p[0] + '$'), p[1]]; });
  var missing = MLX.missing = {};
  function one(t) {
    if (Object.prototype.hasOwnProperty.call(UI, t)) return UI[t];
    if (/^[^A-Za-z]*$/.test(t)) return /\d[.,]\d/.test(t) && !/[\/:]|\d\.\d+\.\d/.test(t) ? num(t) : t;
    for (var i = 0; i < PAT.length; i++) {
      var m = PAT[i][0].exec(t);
      if (m) return PAT[i][1].replace(/\$(\d)(n?)/g, function (_, k, isNum) { var v = m[+k] || ''; return isNum ? num(v) : tr(v); });
    }
    return null;
  }
  function tr(t) {
    var r = one(t); if (r != null) return r;
    var by = [' · ', '\n', '. '];
    for (var i = 0; i < by.length; i++) if (t.indexOf(by[i]) > 0) {
      var parts = t.split(by[i]), hit = 0;
      var out = parts.map(function (p, k) { var end = by[i] === '. ' && k < parts.length - 1 ? '.' : '', x = one(p + end); if (x == null) return p; hit++; return end ? x.replace(/\.$/, '') : x; });
      if (hit === parts.length || (hit && by[i] === ' · ')) return out.join(by[i]);
    }
    if (/\.$/.test(t)) { r = one(t.slice(0, -1)); if (r != null) return r + '.'; }
    return t;
  }
  MLX.tr = function (t) { t = String(t == null ? '' : t); var a = /^\s*/.exec(t)[0], z = /\s*$/.exec(t.slice(a.length))[0], b = t.slice(a.length, t.length - z.length); return b ? a + tr(b) + z : t; };
  MLX.word = function (v) { return FR.values[v] || (v === 'yes' ? 'oui' : v === 'no' ? 'non' : v); };
  MLX.keyName = function (k) { return FR.keys[k]; };

  var SKIP = 'pre, code, textarea, script, style, .mo-sheet-text, [data-nofr]', ATTR = ['aria-label', 'placeholder', 'title', 'alt'];
  var made = new WeakMap();   // what this file wrote, so it does not look at its own work again
  function mark(el) { if (el && el.closest('[lang="en"]')) el.lang = 'fr'; }
  function text(n) {
    var v = n.nodeValue; if (!v || !/\S/.test(v) || made.get(n) === v) return;
    var p = n.parentElement; if (!p || p.closest(SKIP)) return;
    if (/\S\s*\n\s*\S/.test(v) && getComputedStyle(p).whiteSpace.indexOf('pre') === 0) { var ls = v.split('\n').map(MLX.tr).join('\n'); if (ls !== v) { made.set(n, ls); n.nodeValue = ls; mark(p); } return; }
    var clean = v.replace(/\s+/g, ' ').trim(), r = tr(clean);
    if (r !== clean) { var o = v.replace(/^(\s*)[\s\S]*?(\s*)$/, function (_, a, z) { return (a ? ' ' : '') + r + (z ? ' ' : ''); }); made.set(n, o); n.nodeValue = o; mark(p); }
    else if (/[A-Za-z]{3}/.test(clean)) missing[clean] = 1;
  }
  function attrs(el) {
    ATTR.forEach(function (a) { var v = el.getAttribute(a); if (!v) return; var r = MLX.tr(v); if (r !== v) el.setAttribute(a, r); else if (/[A-Za-z]{3}/.test(v)) missing[v] = 1; });
  }
  function walk(root) {
    if (root.nodeType === 3) { text(root); return; }
    if (root.nodeType !== 1 || root.closest(SKIP)) { if (root.nodeType === 1 && root.hasAttribute('aria-label')) attrs(root); return; }
    attrs(root); root.querySelectorAll('[aria-label],[placeholder],[title],[alt]').forEach(attrs);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, all = [];
    while ((n = w.nextNode())) all.push(n);
    all.forEach(text);
  }
  function start() {
    walk(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') text(m.target);
        else if (m.type === 'attributes') attrs(m.target);
        else m.addedNodes.forEach(walk);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
    var title = document.querySelector('title');
    if (title) new MutationObserver(function () { var r = tr(document.title); if (r !== document.title) document.title = r; }).observe(title, { childList: true, characterData: true, subtree: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
