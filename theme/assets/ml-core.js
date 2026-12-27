/* ml-core.js: the catalogue (window.MLC from ml-catalog.js) as small JSON answers for the Python pages, the guest
   bench in localStorage, the visitor's own Claude key, and the helpers every demo engine uses to build its stage.

   Python asks:  MLX.cards(filterJson) -> JSON list of card dicts   MLX.exhibit(id) -> JSON of one exhibit + links
                 MLX.halls() / MLX.tours() / MLX.tour(id) -> JSON  MLX.mount(el, id, onRun) -> {destroy}
   Engines live in ml-cam.js, ml-tfjs.js, ml-audio.js, ml-llm.js, ml-labs.js and register MLX.engines[name]. */
(function () {
  'use strict';
  var MLX = window.MLX = window.MLX || {};
  MLX.engines = MLX.engines || {};
  var LEVEL = { ready: 'Works today', download: 'Downloads a model', edge: 'Borderline', install: 'Install on a PC' };
  var RUNS = { browser: 'In your browser', pc: 'On your PC', cloud: 'Cloud model, your key' };
  var HALL_ICON = { sight: 'eye', hearing: 'ear', voice: 'wave', pictures: 'image', language: 'type', assistants: 'wand',
    builders: 'wrench', motion: 'cube', video: 'film', hood: 'cpu' };
  MLX.HALL_ICON = HALL_ICON;

  function cat() { return window.MLC || { halls: [], exhibits: [], tours: [], samples: {} }; }
  function byId(id) { var l = cat().exhibits; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function hall(id) { var l = cat().halls; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return { id: id, title: id, line: '' }; }
  MLX.byId = byId;
  MLX.samples = function () { return cat().samples || {}; };
  MLX.asset = function (f) { return '_/theme/' + f; };
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function needs(e) {
    var n = [];
    if (e.engine === 'cam') n.push('camera');
    if ((e.engine === 'speech' && e.variant === 'captions') || e.engine === 'audio' || e.variant === 'whisper') n.push('microphone');
    if (e.engine === 'llm') n.push('key');
    return n;
  }

  /* in French, an exhibit whose own page is still English says so on its card */
  function noText(e) { return MLX.lang === 'fr' ? 'No ' + pad(e.no) + (MLX.french(e.id) ? '' : ' · démo en anglais') : 'No. ' + pad(e.no); }

  function card(e) {
    var h = hall(e.hall);
    return { id: e.id, no: e.no, ask: e.ask || '', no_text: noText(e), title: e.title, tagline: e.tagline || '', hall: e.hall,
      hall_title: h.title, icon: HALL_ICON[e.hall] || 'sparkle', runs: e.runs, runs_label: RUNS[e.runs] || e.runs,
      level: e.level, level_label: LEVEL[e.level] || e.level, chore: e.chore || '', before: e.before || '',
      after: e.after || '', needs: needs(e).join(','), href: '#exhibit/' + e.id,
      saved: MLX.local.isSaved(e.id), tried: MLX.local.isTried(e.id) };
  }
  MLX.card = function (id) { var e = byId(id); return JSON.stringify(e ? card(e) : null); };

  function plain(t) { return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function words(e) {
    return [e.ask, e.title, e.tagline, e.chore, e.tech, e.story, (e.uses || []).join(' '), hall(e.hall).title].join(' ');
  }

  /* filter: {hall, runs, level, q, ids:[...]} */
  MLX.cards = function (json) {
    var f = json ? JSON.parse(json) : {};
    var q = plain(f.q || '').trim().split(/\s+/).filter(Boolean);
    var list = cat().exhibits;
    if (f.ids) list = f.ids.map(byId).filter(Boolean);
    var out = list.filter(function (e) {
      if (f.hall && e.hall !== f.hall) return false;
      if (f.runs && e.runs !== f.runs) return false;
      if (f.level && e.level !== f.level) return false;
      if (f.dept && !MLX.inDept(e.id, f.dept)) return false;
      if (q.length) { var w = plain(words(e)); for (var i = 0; i < q.length; i++) if (w.indexOf(q[i]) < 0) return false; }
      return true;
    });
    if (MLX.lang === 'fr' && !f.ids) out = out.filter(function (e) { return MLX.french(e.id); }).concat(out.filter(function (e) { return !MLX.french(e.id); }));
    return JSON.stringify(out.map(card));
  };

  MLX.halls = function () {
    var ex = cat().exhibits;
    return JSON.stringify(cat().halls.map(function (h) {
      var n = ex.filter(function (e) { return e.hall === h.id; }).length;
      return { id: h.id, title: h.title, line: h.line, icon: HALL_ICON[h.id] || 'sparkle', count: n,
        count_text: n + (n === 1 ? ' exhibit' : ' exhibits'), href: '#collection/' + h.id };
    }));
  };

  MLX.counts = function () {
    var ex = cat().exhibits, c = { total: ex.length, browser: 0, pc: 0, cloud: 0, halls: cat().halls.length, tours: cat().tours.length };
    ex.forEach(function (e) { c[e.runs] = (c[e.runs] || 0) + 1; });
    return JSON.stringify(c);
  };

  MLX.exhibit = function (id) {
    var e = byId(id);
    if (!e) return 'null';
    var ex = cat().exhibits, i = ex.indexOf(e);
    var o = JSON.parse(JSON.stringify(e));
    var h = hall(e.hall);
    o.hall_title = h.title; o.hall_line = h.line; o.icon = HALL_ICON[e.hall] || 'sparkle';
    o.no_text = noText(e); o.runs_label = RUNS[e.runs] || e.runs; o.level_label = LEVEL[e.level] || e.level;
    o.needs = needs(e); o.cost = MLX.cost(e); o.clip = MLX.clipOf(e);
    if (o.fail) {
      o.fail.live = !!(o.fail.set && !o.fail.rec); o.fail.saved = !!(o.fail.set && o.fail.set.output);
      var ph = o.fail.credit && (MLX.samples().photos || {})[o.fail.credit]; if (ph) o.fail.credit_text = 'Photo: ' + ph.credit;
      delete o.fail.set;
    }
    o.prev = i > 0 ? card(ex[i - 1]) : null; o.next = i < ex.length - 1 ? card(ex[i + 1]) : null;
    o.related_cards = (e.related || []).map(byId).filter(Boolean).map(card);
    o.tours = cat().tours.filter(function (t) { return t.stops.some(function (s) { return s.id === id; }); })
      .map(function (t) { return { id: t.id, title: t.title, href: '#tours/' + t.id }; });
    o.steps = (e.steps || []).map(function (s, n) { return { n: n + 1, t: s.t, d: s.d }; });
    var ins = e.install || {};
    o.install_steps = (ins.steps || []).map(function (s, n) { return { n: n + 1, t: s.t, code: s.code || '' }; });
    o.learn = (e.learn || []).map(function (l) { return { title: l.title, url: l.url, kind: l.kind }; });
    o.lab = MLX.lab ? JSON.parse(MLX.lab.list()).filter(function (x) { return MLX.lab.forExhibit(id).indexOf(x.id) >= 0; }) : [];
    if (o.demo) { delete o.demo.samples; delete o.demo.schema; delete o.demo.docs; }
    return JSON.stringify(o);
  };

  MLX.tours = function () {
    return JSON.stringify(cat().tours.map(function (t) {
      return { id: t.id, title: t.title, line: t.line, icon: t.icon || 'route', count: t.stops.length,
        count_text: t.stops.length + ' stops', href: '#tours/' + t.id,
        firsts: t.stops.slice(0, 4).map(function (s) { var e = byId(s.id); return e ? e.title : ''; }).join(' · ') };
    }));
  };

  MLX.tour = function (id) {
    var t = cat().tours.filter(function (x) { return x.id === id; })[0];
    if (!t) return 'null';
    return JSON.stringify({ id: t.id, title: t.title, line: t.line, icon: t.icon || 'route',
      stops: t.stops.map(function (s, n) { var e = byId(s.id); if (!e) return null;
        var c = card(e); c.note = s.note; c.when = s.when || ('Stop ' + (n + 1)); c.stop = n + 1; return c; }).filter(Boolean) });
  };

  /* ---------------------------------------------------------------- the guest bench (this browser) */
  function lget(k) { try { return JSON.parse(localStorage.getItem('mlshowcase.' + k) || '[]'); } catch (err) { return []; } }
  function lset(k, v) { try { localStorage.setItem('mlshowcase.' + k, JSON.stringify(v)); } catch (err) { /* storage full or off: the bench just isn't kept */ } }
  MLX.local = {
    saved: function () { return lget('saved'); },
    tried: function () { return lget('tried'); },
    isSaved: function (id) { return lget('saved').indexOf(id) >= 0; },
    isTried: function (id) { return lget('tried').indexOf(id) >= 0; },
    toggleSave: function (id) { var s = lget('saved'), i = s.indexOf(id); if (i >= 0) s.splice(i, 1); else s.unshift(id); lset('saved', s); return i < 0; },
    setSaved: function (id, on) { var s = lget('saved').filter(function (x) { return x !== id; }); if (on) s.unshift(id); lset('saved', s); },
    markTried: function (id) { var s = lget('tried').filter(function (x) { return x !== id; }); s.unshift(id); lset('tried', s.slice(0, 200)); },
    json: function () { return JSON.stringify({ saved: lget('saved'), tried: lget('tried') }); },
    clearMerged: function () { lset('merged', [1]); },
    merged: function () { return lget('merged').length > 0; }
  };

  /* ---------------------------------------------------------------- the visitor's own Claude key (never sent to our server) */
  var MODELS = [['claude-opus-5-5', 'Claude Opus 5.5 (best)'], ['claude-sonnet-5-5', 'Claude Sonnet 5.5 (faster)'], ['claude-haiku-5-5', 'Claude Haiku 5.5 (cheapest)']];
  MLX.MODELS = MODELS;
  MLX.key = {
    get: function () { try { return localStorage.getItem('mlshowcase.claude_key') || ''; } catch (err) { return ''; } },
    set: function (k) { localStorage.setItem('mlshowcase.claude_key', String(k || '').trim()); },
    clear: function () { localStorage.removeItem('mlshowcase.claude_key'); },
    has: function () { return !!MLX.key.get(); },
    model: function () { try { return localStorage.getItem('mlshowcase.claude_model') || MODELS[0][0]; } catch (err) { return MODELS[0][0]; } },
    setModel: function (m) { localStorage.setItem('mlshowcase.claude_model', m); },
    masked: function () { var k = MLX.key.get(); return k ? k.slice(0, 10) + '...' + k.slice(-4) : ''; }
  };
  MLX.onKeyChange = [];
  MLX.keyChanged = function () { MLX.onKeyChange.forEach(function (f) { try { f(); } catch (err) { console.error(err); } }); };

  /* ---------------------------------------------------------------- helpers for engines */
  var h = MLX.h = function (tag, a, kids) {
    var el = document.createElement(tag);
    a = a || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v == null || v === false) return;
      if (k === 'text') el.textContent = v;
      else if (k === 'class') el.className = v;
      else if (k === 'style') el.setAttribute('style', v);
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  };
  MLX.icon = function (name) { return h('i', { class: 'ic ic-' + name, 'aria-hidden': 'true' }); };
  MLX.btn = function (label, icon, cls, onclick) {
    return h('button', { type: 'button', class: 'dm-btn' + (cls ? ' ' + cls : ''), onclick: onclick },
      [icon ? MLX.icon(icon) : null, h('span', { text: label })]);
  };
  MLX.busy = function (b, on) { b.disabled = !!on; b.classList.toggle('is-busy', !!on); };
  MLX.status = function (parent) {
    var el = h('p', { class: 'dm-status', role: 'status', 'aria-live': 'polite' });
    parent.appendChild(el);
    return { el: el, set: function (text, kind) { el.textContent = text || ''; el.className = 'dm-status' + (kind ? ' ' + kind : ''); } };
  };
  MLX.seg = function (options, value, onchange, label) {
    var wrap = h('div', { class: 'dm-seg', role: 'group', 'aria-label': label || 'Choose' });
    var btns = options.map(function (o) {
      var b = h('button', { type: 'button', 'data-v': o[0], 'aria-pressed': String(o[0] === value), class: o[0] === value ? 'on' : '' }, [o[2] ? MLX.icon(o[2]) : null, h('span', { text: o[1] })]);
      b.addEventListener('click', function () {
        btns.forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
        onchange(o[0]);
      });
      return b;
    });
    btns.forEach(function (b) { wrap.appendChild(b); });
    wrap.set = function (v) { btns.forEach(function (x) { var on = x.getAttribute('data-v') === v; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); };
    return wrap;
  };
  /* bars: rows [{label, value 0..1, text, hot}] */
  MLX.bars = function (parent, rows) {
    parent.textContent = '';
    rows.forEach(function (r) {
      var fill = h('i', { style: 'transform: scaleX(' + Math.max(0, Math.min(1, r.value)).toFixed(4) + ')' });
      parent.appendChild(h('div', { class: 'dm-barrow' + (r.hot ? ' hot' : '') }, [
        h('span', { class: 'dm-barlabel', text: r.label }), h('span', { class: 'dm-bar' }, [fill]), h('b', { text: r.text == null ? Math.round(r.value * 100) + '%' : r.text })]));
    });
  };
  /* a generic, readable view of a JSON answer: strings -> paragraphs, lists -> lists, lists of objects -> tables */
  function label(k) { return (MLX.keyName && MLX.keyName(k)) || String(k).replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }); }
  function word(v) { return MLX.word ? MLX.word(v) : v; }
  MLX.render = function (parent, v) {
    parent.textContent = '';
    parent.appendChild(renderValue(v, 0));
  };
  function renderValue(v, depth) {
    if (v == null) return h('span', { class: 'dm-faint', text: 'none' });
    if (Array.isArray(v)) {
      if (!v.length) return h('span', { class: 'dm-faint', text: 'none' });
      if (typeof v[0] === 'object' && v[0] !== null && !Array.isArray(v[0])) {
        var keys = Object.keys(v[0]);
        var wrap = h('div', { class: 'dm-tablewrap', tabindex: '0' });
        var t = h('table', { class: 'dm-table' });
        t.appendChild(h('thead', {}, [h('tr', {}, keys.map(function (k) { return h('th', { text: label(k) }); }))]));
        t.appendChild(h('tbody', {}, v.map(function (row) {
          return h('tr', {}, keys.map(function (k) { var c = row[k]; return h('td', {}, [typeof c === 'object' && c !== null ? renderValue(c, depth + 1) : document.createTextNode(c == null ? '' : word(String(c)))]); }));
        })));
        wrap.appendChild(t);
        return wrap;
      }
      return h('ul', { class: 'dm-list' }, v.map(function (x) { return h('li', {}, [typeof x === 'object' ? renderValue(x, depth + 1) : document.createTextNode(String(x))]); }));
    }
    if (typeof v === 'object') {
      return h('dl', { class: 'dm-kv' + (depth ? ' nested' : '') }, Object.keys(v).reduce(function (acc, k) {
        acc.push(h('dt', { text: label(k) }));
        var x = v[k];
        acc.push(h('dd', {}, [typeof x === 'object' && x !== null ? renderValue(x, depth + 1) : document.createTextNode(word(typeof x === 'boolean' ? (x ? 'yes' : 'no') : String(x)))]));
        return acc;
      }, []));
    }
    return h('p', { class: 'dm-text', text: word(String(v)) });
  }

  var modCache = {}, scriptCache = {};
  MLX.loadModule = function (url) { if (!modCache[url]) modCache[url] = import(url).catch(function (err) { delete modCache[url]; throw err; }); return modCache[url]; };
  MLX.loadScript = function (url) {
    if (!scriptCache[url]) scriptCache[url] = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = url; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = res; s.onerror = function () { delete scriptCache[url]; rej(new Error('Could not load ' + url)); };
      document.head.appendChild(s);
    });
    return scriptCache[url];
  };
  MLX.img = function (src) {
    return new Promise(function (res, rej) {
      var i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async';
      i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('Image did not load: ' + src)); }; i.src = src;
    });
  };
  MLX.err = function (e) { return (e && (e.message || e.name)) ? String(e.message || e.name) : String(e); };
  MLX.reduced = function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; };

  /* camera / microphone with a plain-words error */
  MLX.camera = function (video, facing) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('This browser has no camera access here (it needs HTTPS).'));
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: facing || 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      .then(function (stream) { video.srcObject = stream; video.muted = true; video.playsInline = true; return video.play().then(function () { return stream; }); })
      .catch(function (e) { throw new Error(e && e.name === 'NotAllowedError' ? 'Camera permission was refused. Allow it in the address bar, or use the sample photo.' : 'No camera: ' + MLX.err(e)); });
  };
  MLX.mic = function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('This browser has no microphone access here (it needs HTTPS).'));
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
      .catch(function (e) { throw new Error(e && e.name === 'NotAllowedError' ? 'Microphone permission was refused. Allow it in the address bar, or use the sample clips.' : 'No microphone: ' + MLX.err(e)); });
  };
  MLX.stopStream = function (s) { if (s) s.getTracks().forEach(function (t) { t.stop(); }); };

  /* A standard stage: a choice of modes on top, the body, the status line and a footnote.
     modes: [[value, label, icon]]  -> returns {root, bar, body, status, note, mode()} and calls onMode(value) */
  MLX.stage = function (el, opts) {
    var root = h('div', { class: 'dm' });
    var bar = h('div', { class: 'dm-top' });
    var current = opts.modes ? opts.modes[0][0] : '';
    var seg = opts.modes && opts.modes.length > 1 ? MLX.seg(opts.modes, current, function (v) { current = v; opts.onMode && opts.onMode(v); }, 'How to run it') : null;
    if (seg) bar.appendChild(seg);
    if (opts.tools) bar.appendChild(opts.tools);
    var body = h('div', { class: 'dm-body' });
    root.appendChild(bar); root.appendChild(body);
    var st = MLX.status(root);
    var note = h('p', { class: 'dm-note' });
    if (opts.note) note.textContent = opts.note;
    root.appendChild(note);
    el.appendChild(root);
    return { root: root, bar: bar, body: body, status: st, note: note, seg: seg, mode: function () { return current; },
      setMode: function (v) { current = v; if (seg) seg.set(v); } };
  };

  /* ---------------------------------------------------------------- mounting an exhibit's demo */
  MLX.mount = function (el, id, onRun, settings) {
    var e = byId(id);
    el.textContent = ''; if (e && MLX.lang === 'fr') el.lang = MLX.french(id) ? 'fr' : 'en';
    if (!e) { el.appendChild(h('p', { class: 'dm-note', text: 'This exhibit is not in the catalogue.' })); return { destroy: function () {} }; }
    var ctx = {
      ex: e, settings: settings || '', samples: MLX.samples(),
      ran: function (mode) {
        MLX.local.markTried(e.id);
        try { if (onRun) onRun(mode); } catch (err) { console.error(err); }
      }
    };
    var make = MLX.engines[e.engine];
    var inst = null;
    if (!make) {
      el.appendChild(h('p', { class: 'dm-note', text: 'This demo is not ready yet.' }));
    } else {
      try { inst = make(el, e, ctx) || {}; } catch (err) {
        console.error(err);
        el.appendChild(h('p', { class: 'dm-status err', text: 'The demo could not start: ' + MLX.err(err) }));
      }
    }
    var more = cat().more || {}, own = inst && inst.file;
    MLX.ownFile(el.querySelector('.dm') || el, own, own ? '' : (more.nofile || {})[e.id]);
    return { fail: function () { if (inst && inst.fail && e.fail && e.fail.set) { inst.fail(JSON.parse(JSON.stringify(e.fail.set))); return true; } return false; }, inst: inst,
      destroy: function () { MLX.closeFiles(); try { if (inst && inst.destroy) inst.destroy(); } catch (err) { console.error(err); } el.textContent = ''; } };
  };

  /* copy text with a fallback for browsers without the async clipboard */
  MLX.copy = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
    return Promise.resolve(fallback());
    function fallback() {
      var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (err) { ok = false; } t.remove(); return ok;
    }
  };
  MLX.download = function (name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  };
  MLX.script = function (id) { var e = byId(id); var s = e && e.install && e.install.script; return s ? JSON.stringify(s) : 'null'; };
})();
