/* ml-more.js: what every exhibit shares around its demo. Loaded after ml-core.js, before the engines.
     MLX.tweak(img, how)      the same photo made harder (dark, turned, cropped ...), for "What it gets wrong"
     MLX.readFile(file, kind) the visitor's own file, checked and opened in this browser: photo, audio or text
     MLX.ownFile(...)         the "Your own file" line under a demo
     MLX.record(...)          a 20-second silent clip of this tab, saved on the visitor's device
     MLX.flow(...)            a process map: who does which step
   Nothing in this file sends anything anywhere. */
(function () {
  'use strict';
  var MLX = window.MLX, h = MLX.h;

  /* ---------------------------------------------------------------- the same photo, made harder */
  MLX.tweak = function (img, how) {
    how = how || {};
    var w = img.naturalWidth || img.width, hh = img.naturalHeight || img.height, s = Math.min(1, 960 / Math.max(w, hh)), cr = how.crop || [0, 0, 1, 1];
    var cw = Math.round(w * cr[2] * s), ch = Math.round(hh * cr[3] * s), side = how.turn === 90 || how.turn === 270;
    var c = document.createElement('canvas'); c.width = side ? ch : cw; c.height = side ? cw : ch;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.save(); g.translate(c.width / 2, c.height / 2); if (how.turn) g.rotate(how.turn * Math.PI / 180);
    if (how.blur) g.filter = 'blur(' + how.blur + 'px)';
    g.drawImage(img, w * cr[0], hh * cr[1], w * cr[2], hh * cr[3], -cw / 2, -ch / 2, cw, ch); g.restore();
    if (how.cover) { g.fillStyle = how.fill || '#4a5a66'; g.fillRect(how.cover[0] * c.width, how.cover[1] * c.height, how.cover[2] * c.width, how.cover[3] * c.height); }
    if (how.dark) { g.fillStyle = 'rgba(0,0,0,' + how.dark + ')'; g.fillRect(0, 0, c.width, c.height); }
    if (how.small) {
      var t = document.createElement('canvas'); t.width = c.width; t.height = c.height; var tg = t.getContext('2d');
      tg.fillStyle = '#8b948f'; tg.fillRect(0, 0, t.width, t.height); var sw = c.width * how.small, sh = c.height * how.small;
      tg.drawImage(c, (t.width - sw) / 2, (t.height - sh) / 2, sw, sh); return t;
    }
    return c;
  };
  MLX.blobUrl = function (canvas) { return new Promise(function (res) { canvas.toBlob(function (b) { res(URL.createObjectURL(b)); }, 'image/jpeg', 0.92); }); };

  /* ---------------------------------------------------------------- the visitor's own file: checked, opened here, not kept */
  var LIMIT = {
    photo: { mb: 15, accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'image', button: 'Choose a photo', say: 'JPG, PNG or WebP, up to 15 MB.' },
    audio: { mb: 25, secs: 180, accept: 'audio/*,.mp3,.wav,.m4a,.ogg', icon: 'volume', button: 'Choose a sound file', say: 'MP3, WAV, M4A or OGG, up to 25 MB and 3 minutes.' },
    text: { mb: 0.2, accept: '.txt,.md,.csv,.eml,.json,text/plain', icon: 'type', button: 'Choose a text file', say: 'Plain text (TXT, MD, CSV or EML), up to 200 KB.' }
  };
  MLX.FILES = LIMIT;
  var open = [];   // object addresses of opened files, let go of when the exhibit closes
  MLX.closeFiles = function () { open.forEach(function (u) { URL.revokeObjectURL(u); }); open = []; };
  function url(blob) { var u = URL.createObjectURL(blob); open.push(u); return u; }
  /* -> photo: a canvas (at most 1600 px) with .src, an address that only works in this tab; audio: an AudioBuffer; text: a string */
  MLX.readFile = function (file, kind) {
    var L = LIMIT[kind];
    if (!file) return Promise.reject(new Error('No file chosen.'));
    if (!file.size) return Promise.reject(new Error('This file is empty.'));
    if (file.size > L.mb * 1048576) return Promise.reject(new Error('This file is too big. The limit here is ' + (L.mb < 1 ? '200 KB' : L.mb + ' MB') + '.'));
    if (kind === 'photo') {
      if (/heic|heif/i.test(file.type + file.name)) return Promise.reject(new Error('This is a HEIC photo, which most browsers cannot open. Save it as JPG first.'));
      return MLX.img(url(file)).then(function (img) {
        var s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        return new Promise(function (res) { c.toBlob(function (b) { c.src = url(b); res(c); }, 'image/jpeg', 0.92); });
      }, function () { throw new Error('This browser cannot open that file as a photo.'); });
    }
    if (kind === 'audio') return file.arrayBuffer().then(MLX.decode).then(function (ab) {
      if (ab.duration > L.secs) throw new Error('This recording is longer than 3 minutes. Cut out a shorter piece first.');
      return ab;
    }, function () { throw new Error('This browser cannot open that file as sound.'); });
    return file.arrayBuffer().then(function (b) {
      var u8 = new Uint8Array(b), t;
      if ([].slice.call(u8, 0, 4000).indexOf(0) >= 0) throw new Error('This is not a plain text file. Copy the text out of it and paste it in the box.');
      try { t = new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch (e) { t = new TextDecoder('windows-1252').decode(u8); }
      return t.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').trim();
    });
  };
  /* sound bytes -> 16,000 samples a second, one channel */
  MLX.decode = function (buf) { var AC = window.OfflineAudioContext || window.webkitOfflineAudioContext; return new AC(1, 16000, 16000).decodeAudioData(buf); };
  MLX.mono = function (ab) {
    var d = ab.getChannelData(0); if (ab.numberOfChannels < 2) return d;
    var e = ab.getChannelData(1), m = new Float32Array(d.length); for (var i = 0; i < d.length; i++) m[i] = (d[i] + e[i]) / 2; return m;
  };
  MLX.clip = function (file) { return fetch(MLX.asset(file)).then(function (r) { if (!r.ok) throw new Error('Clip did not load'); return r.arrayBuffer(); }).then(MLX.decode); };
  /* a button that opens a file of one kind; onFile gets what readFile returns */
  MLX.fileButton = function (kind, label, icon, onFile, onError) {
    var L = LIMIT[kind], inp = h('input', { type: 'file', accept: L.accept, class: 'dm-file', tabindex: '-1', 'aria-label': label || L.button });
    var b = MLX.btn(label || L.button, icon || L.icon, '', function () { inp.click(); });
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      MLX.readFile(f, kind).then(function (x) { return onFile(x, f); }).catch(function (e) { onError(MLX.err(e)); });
      inp.value = '';
    });
    var wrap = h('span', { class: 'dm-pick' }, [b, inp]); wrap.button = b; return wrap;
  };

  /* The line under every demo. own = {kind, use(content, file), note} from the engine, or a reason why there is none. */
  MLX.ownFile = function (parent, own, why) {
    var box = h('section', { class: 'mo-own', 'aria-label': 'Your own file' });
    if (!own) { if (!why) return null; box.appendChild(h('p', {}, [h('b', { text: 'Your own file' }), document.createTextNode(' '), h('span', { text: why })])); parent.appendChild(box); return box; }
    var L = LIMIT[own.kind], say = MLX.status(h('div'));
    var btn = MLX.fileButton(own.kind, own.button, null, function (x, f) { say.set('Opened ' + f.name + ' in this tab.', 'ok'); own.use(x, f); }, function (m) { say.set(m, 'err'); });
    box.appendChild(h('div', { class: 'mo-own-in' }, [btn, h('p', {}, [h('b', { text: 'Your own file' }), document.createTextNode(' '), h('span', { text: own.say || L.say }), document.createTextNode(' '),
      h('span', { text: own.note || 'It is opened in this browser, not sent anywhere and not kept: closing the page forgets it.' })])]));
    box.appendChild(say.el);
    parent.appendChild(box);
    return box;
  };

  /* ---------------------------------------------------------------- a 20-second silent clip of this tab */
  MLX.canRecord = function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && window.MediaRecorder); };
  MLX.record = function (name, seconds, tell, onDone) {
    var chunks = [], rec, timer = 0, left = seconds;
    function stop() { clearInterval(timer); if (rec && rec.state !== 'inactive') rec.stop(); }
    navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include' }).then(function (stream) {
      var type = ['video/mp4;codecs=avc1.42E01F', 'video/webm;codecs=vp9', 'video/webm'].filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0];
      rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2500000 });
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        MLX.stopStream(stream);
        var b = new Blob(chunks, { type: type }), a = h('a', { href: URL.createObjectURL(b), download: name + (type.indexOf('mp4') > 0 ? '.mp4' : '.webm') });
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 8000);
        tell('Saved on your device: ' + a.download + '. Nothing was uploaded.'); onDone();
      };
      stream.getVideoTracks()[0].addEventListener('ended', stop);
      rec.start(); tell('Recording: ' + left + ' seconds left. Use the demo now.');
      timer = setInterval(function () { left--; if (left <= 0) stop(); else tell('Recording: ' + left + ' seconds left. Use the demo now.'); }, 1000);
    }).catch(function (e) { tell(e && e.name === 'NotAllowedError' ? 'Recording was not allowed, so nothing was recorded.' : 'This browser could not record: ' + MLX.err(e)); onDone(); });
    return stop;
  };

  /* ---------------------------------------------------------------- a process map: {lanes, steps: [{who, t, m}]} drawn as a path through lanes
     who: person | model | rule. It is a picture of the numbered list the page shows beside it, so it is hidden from screen readers. */
  var WHO = { person: 0, model: 1, rule: 1 };
  MLX.flow = function (host, steps, names) {
    host.textContent = '';
    var wide = host.clientWidth > 620, n = steps.length, NS = 'http://www.w3.org/2000/svg';
    function s(tag, a, kids) { var e = document.createElementNS(NS, tag); Object.keys(a).forEach(function (k) { e.setAttribute(k, a[k]); }); (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
    var W = wide ? Math.max(host.clientWidth, 640) : host.clientWidth || 340, gap = wide ? (W - 130) / n : 74, H = wide ? (steps.some(function (x) { return x.who !== 'person'; }) ? 190 : 84) : 40 + n * gap;
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'aria-hidden': 'true', class: 'mo-flow' });
    var two = steps.some(function (x) { return x.who !== 'person'; });
    function at(i) { var lane = WHO[steps[i].who]; return wide ? [120 + gap * i + 12, lane ? 152 : 58] : [lane ? W - 34 : 34, 46 + i * gap]; }
    if (wide) {
      [[names[0], 58]].concat(two ? [[names[1], 152]] : []).forEach(function (l) {
        svg.appendChild(s('line', { x1: 120, x2: W, y1: l[1], y2: l[1], class: 'mo-lane' }));
        var t = s('text', { x: 0, y: l[1] + 5, class: 'mo-lanet' }); t.textContent = l[0]; svg.appendChild(t);
      });
    }
    var d = '';
    for (var i = 0; i < n; i++) { var p = at(i); if (!i) d = 'M' + p; else { var q = at(i - 1); d += wide ? ' C' + [q[0] + gap / 2, q[1], p[0] - gap / 2, p[1], p[0], p[1]] : ' C' + [q[0], q[1] + gap / 2, p[0], p[1] - gap / 2, p[0], p[1]]; } }
    svg.appendChild(s('path', { d: d, class: 'mo-path' }));
    steps.forEach(function (x, i) {
      var p = at(i), k = x.who === 'person' ? 'p' : x.who === 'model' ? 'm' : 'r', r = 13;
      svg.appendChild(k === 'p' ? s('circle', { cx: p[0], cy: p[1], r: r, class: 'mo-n p' }) : s('rect', { x: p[0] - r, y: p[1] - r, width: r * 2, height: r * 2, rx: k === 'm' ? 4 : 0, class: 'mo-n ' + k }));
      var t = s('text', { x: p[0], y: p[1] + 5, class: 'mo-num ' + k, 'text-anchor': 'middle' }); t.textContent = String(i + 1); svg.appendChild(t);
      if (x.m) { var m = s('text', { x: wide ? p[0] : (WHO[x.who] ? p[0] - 24 : p[0] + 24), y: wide ? p[1] - 24 : p[1] + 5, class: 'mo-min', 'text-anchor': wide ? 'middle' : WHO[x.who] ? 'end' : 'start' }); m.textContent = x.m + ' min'; svg.appendChild(m); }
    });
    host.appendChild(svg);
  };

  /* ---------------------------------------------------------------- departments, cost lines, clips, comparing */
  function more() { return (window.MLC || {}).more || {}; }
  function depts() { return more().depts || []; }
  MLX.inDept = function (id, dept) { return depts().some(function (d) { return d.id === dept && d.demos.some(function (x) { return x[0] === id; }); }); };
  MLX.depts = function () { return JSON.stringify(depts().map(function (d) { return { id: d.id, title: d.t, line: d.line, count: d.demos.length, href: '#work/' + d.id }; })); };
  function sum(l) { return l.reduce(function (a, x) { return a + (x.who === 'person' ? x.m || 0 : 0); }, 0); }
  MLX.WHO = { person: 'A person', model: 'The model', rule: 'A fixed rule' };
  MLX.dept = function (id) {
    var d = depts().filter(function (x) { return x.id === id; })[0]; if (!d) return 'null';
    function rows(l) { return l.map(function (x, i) { return { n: i + 1, t: x.t, who: x.who, who_text: MLX.WHO[x.who], min: x.m ? x.m + ' min' : '' }; }); }
    return JSON.stringify({ id: d.id, title: d.t, line: d.line, job: d.job, before: rows(d.before), after: rows(d.after), before_min: sum(d.before), after_min: sum(d.after),
      demos: d.demos.map(function (x) { var c = JSON.parse(MLX.card(x[0])); c.why = x[1]; return c; }) });
  };
  MLX.drawFlow = function (host, id, which) {
    var d = depts().filter(function (x) { return x.id === id; })[0]; if (!d) return;
    MLX.flow(host, d[which], MLX.lang === 'fr' ? (which === 'before' ? ['Des gens'] : ['Des gens', 'Ordinateur']) : which === 'before' ? ['People'] : ['People', 'Computer']);
  };
  function n(x) { return String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function usd(x) { return '$' + (x >= 0.1 ? x.toFixed(2) : x >= 0.001 ? x.toFixed(4) : x.toFixed(5)); }
  function cents(x) { x *= 100; return x < 0.1 ? 'under 0.1' : x < 1 ? x.toFixed(1) : String(Math.round(x)); }
  MLX.cost = function (e) {
    var c = e.cost || {}, p = more().prices || {}, o = { hw: c.hw || 'any computer', note: c.note || '', url: c.url || '', src: '', maths: '' }, day = more().checked || '';
    if (c.kind === 'claude') {
      var f = function (m) { return (c.tin * m[1] + c.tout * m[2]) / 1e6; }, lo = f(p.haiku), hi = f(p.opus);
      o.line = (lo < 0.001 ? 'From ' : 'About ') + cents(lo) + ' to ' + cents(hi) + ' US cents a run, paid to Anthropic with your own key';
      o.maths = [p.haiku, p.opus].map(function (m) { return m[0] + ': ' + n(c.tin) + ' tokens in × $' + m[1].toFixed(2) + ' + ' + n(c.tout) + ' out × $' + m[2].toFixed(2) + ', per million = ' + usd(f(m)); }).join('\n');
      o.src = 'Anthropic\'s price list, read ' + p.date; o.url = p.url;
      o.note = o.note || 'The token counts come from our own saved runs. Your text will differ.';
    } else if (c.kind === 'gpu') {
      o.line = 'Free per run on your own computer' + (c.gb ? ', after ' + (c.gb < 1 ? Math.round(c.gb * 1000) + ' MB' : c.gb + ' GB') + ' of files' : '');
      o.src = 'File sizes on the model\'s own page, read ' + day;
    } else {
      o.line = 'Free to run in this browser, ' + (c.mb ? 'after a ' + (c.mb < 1 ? c.mb : Math.round(c.mb * 10) / 10) + ' MB download' : 'nothing to download');
      o.src = c.url ? 'The size of the model file itself, read ' + day : '';
    }
    return o;
  };
  MLX.clipOf = function (e) { var c = (more().clips || {})[e.id]; return c ? { file: MLX.asset(c.file), poster: MLX.asset(c.poster), caption: c.caption, name: c.file, kb: c.kb } : null; };
  MLX.names = function () { return JSON.stringify(window.MLC.exhibits.map(function (e) { return [e.title, e.id]; })); };
  /* figures typed on one exhibit's page, kept for this visit only, so the brief can use them */
  var typed = {};
  MLX.est = { get: function (id) { return JSON.stringify(typed[id] || null); }, set: function (id, v) { typed[id] = JSON.parse(v); } };
  MLX.site = function () { return location.origin + location.pathname; };
})();
