/* ml-llm.js: the exhibits that use a large language model (Claude). Every one opens on a saved sample run (Claude's real
   answer, saved ahead of time), so nobody needs a key to see what happens. With the visitor's own Anthropic key the same
   request runs live, straight from this browser to api.anthropic.com: the key is kept in this browser only.
   Translate and summarise can also run on Chrome's built-in, on-device AI when the browser has it. */
(function () {
  'use strict';
  var MLX = window.MLX, h = MLX.h;
  var API = 'https://api.anthropic.com/v1/messages';
  var PRICE = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5] };

  /* ------------------------------------------------------------------ the Claude call */
  function headers(key, beta) {
    var hd = { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' };
    if (beta) hd['anthropic-beta'] = 'server-side-fallback-2026-07-01';
    return hd;
  }
  function explain(status, body) {
    var msg = body && body.error && body.error.message ? body.error.message : '';
    if (status === 401) return 'Anthropic refused the key. Check it in Claude key settings.';
    if (status === 403) return 'This key is not allowed to use that model. ' + msg;
    if (status === 429) return 'Too many requests on this key right now. Wait a minute and try again.';
    if (status === 529 || status === 503) return 'Claude is busy right now. Try again in a moment.';
    if (status === 400 && /credit|balance/i.test(msg)) return 'The key has no credit left. Add credit in the Claude Console.';
    return 'Claude answered with an error (' + status + '). ' + msg;
  }
  MLX.claude = function (body) {
    var key = MLX.key.get();
    if (!key) return Promise.reject(new Error('No Claude key yet.'));
    body = JSON.parse(JSON.stringify(body));
    body.model = body.model || MLX.key.model();
    var fb = body.model !== 'claude-haiku-5-5';
    if (fb) body.fallbacks = 'default';
    function send(withFb) {
      var b = JSON.parse(JSON.stringify(body));
      if (!withFb) delete b.fallbacks;
      return fetch(API, { method: 'POST', headers: headers(key, withFb), body: JSON.stringify(b) }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.ok) return j;
          if (withFb && r.status === 400 && /fallback|beta/i.test(JSON.stringify(j))) return send(false);
          throw new Error(explain(r.status, j));
        });
      }, function () { throw new Error('Could not reach api.anthropic.com. Check the connection (or an ad blocker).'); });
    }
    return send(fb).then(function (j) {
      if (j.stop_reason === 'refusal') throw new Error('Claude declined this request. Try different wording.');
      return j;
    });
  };
  function textOf(resp) { return (resp.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join(''); }
  function cost(resp) {
    var u = resp.usage || {}, p = PRICE[resp.model] || PRICE[MLX.key.model()] || [4, 20];
    var c = ((u.input_tokens || 0) * p[0] + (u.output_tokens || 0) * p[1]) / 1e6;
    return (u.input_tokens || 0) + ' tokens in, ' + (u.output_tokens || 0) + ' out, about $' + (c < 0.01 ? c.toFixed(4) : c.toFixed(3)) + ' on your key';
  }
  MLX.claudeCost = cost;

  /* ------------------------------------------------------------------ the key panel (also used by the Key settings dialog) */
  MLX.keyPanel = function (el, onDone) {
    el.textContent = '';
    var has = MLX.key.has();
    var inp = h('input', { type: 'password', class: 'dm-input', autocomplete: 'off', spellcheck: 'false', placeholder: has ? MLX.key.masked() : 'sk-ant-...', 'aria-label': 'Your Anthropic API key' });
    var sel = h('select', { class: 'dm-input dm-select', 'aria-label': 'Model' }, MLX.MODELS.map(function (m) { return h('option', { value: m[0], text: m[1] }); }));
    sel.value = MLX.key.model();
    sel.addEventListener('change', function () { MLX.key.setModel(sel.value); MLX.keyChanged(); });
    var st = MLX.status(el);
    var save = MLX.btn(has ? 'Replace key' : 'Save key', 'key', 'primary', function () {
      var k = inp.value.trim();
      if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(k)) { st.set('That does not look like an Anthropic key (it starts with sk-ant-).', 'err'); return; }
      MLX.key.set(k); inp.value = ''; MLX.keyChanged(); st.set('Saved in this browser.', 'ok'); MLX.keyPanel(el, onDone); if (onDone) onDone(true);
    });
    var test = MLX.btn('Test it', 'check', '', function () {
      MLX.busy(test, true); st.set('Asking Claude to say hello...', 'busy');
      MLX.claude({ max_tokens: 200, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Reply with the single word: ready' }] })
        .then(function (r) { st.set('Works. Claude said "' + textOf(r).trim().slice(0, 40) + '" (' + cost(r) + ').', 'ok'); })
        .catch(function (e) { st.set(MLX.err(e), 'err'); }).then(function () { MLX.busy(test, false); });
    });
    var forget = MLX.btn('Forget key', 'trash', '', function () { MLX.key.clear(); MLX.keyChanged(); MLX.keyPanel(el, onDone); if (onDone) onDone(false); });
    el.insertBefore(h('div', { class: 'dm-keypanel' }, [
      h('p', { class: 'dm-faint', text: has ? 'A key is saved in this browser: ' + MLX.key.masked() : 'Paste an Anthropic API key to run the language exhibits live. Get one at console.anthropic.com.' }),
      h('div', { class: 'dm-row' }, [inp, save]),
      h('div', { class: 'dm-row' }, [h('label', { class: 'dm-inline' }, [document.createTextNode('Model '), sel]), has ? test : null, has ? forget : null]),
      h('p', { class: 'dm-note', text: 'The key stays in this browser (localStorage) and goes only to api.anthropic.com, never to our server. Each run costs a fraction of a cent to a few cents on your account. Use a key with a low spending limit.' })
    ]), st.el);
  };

  /* ------------------------------------------------------------------ helpers */
  function markTokens(root) { // highlight [NAME]-style placeholders in redacted text
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [], n;
    while ((n = walker.nextNode())) if (/\[[A-ZÉ_]{3,}\]/.test(n.nodeValue)) nodes.push(n);
    nodes.forEach(function (t) {
      var frag = document.createDocumentFragment(), parts = t.nodeValue.split(/(\[[A-ZÉ_]{3,}\])/);
      parts.forEach(function (p) { frag.appendChild(/^\[[A-ZÉ_]{3,}\]$/.test(p) ? h('mark', { class: 'dm-mark', text: p }) : document.createTextNode(p)); });
      t.parentNode.replaceChild(frag, t);
    });
  }
  function show(out, value, raw) {
    out.textContent = '';
    var tabs = h('div', { class: 'dm-row' });
    var view = h('div', { class: 'dm-result' });
    var seg = MLX.seg([['read', 'Readable'], ['json', 'JSON']], 'read', function (v) {
      view.textContent = '';
      if (v === 'json') view.appendChild(h('pre', { class: 'dm-code', tabindex: '0', text: JSON.stringify(value, null, 2) }));
      else { MLX.render(view, value); markTokens(view); }
    }, 'Answer view');
    tabs.appendChild(seg);
    out.appendChild(tabs); out.appendChild(view);
    MLX.render(view, value); markTokens(view);
    var alt = value && (value.alt || value.alt_text); // counted here, not by the model
    if (alt) out.appendChild(h('p', { class: 'dm-action', text: 'The short text has ' + alt.length + ' characters' + (alt.length > 125 ? ', over the 125 it was asked for.' : ', within the 125 it was asked for.') }));
  }
  function photoFor(ref, S) {
    var name = String(ref).replace(/^photo:/, ''), P = S.photos || {};
    var p = P[name] || P[name.replace(/-/g, '')] || P[name.replace(/-/g, '_')];
    return p ? p : { file: 's-' + name + '.jpg' };
  }
  function toBase64(src) {
    return MLX.img(src).then(function (img) {
      var s = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
      var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.85).split(',')[1];
    });
  }
  function disclose(ex) {
    var d = ex.demo || {};
    var body = h('div', {}, [h('h4', { class: 'dm-h', text: 'The instructions' }), h('pre', { class: 'dm-code', tabindex: '0', text: d.system || '' })]);
    if (d.schema) { body.appendChild(h('h4', { class: 'dm-h', text: 'The shape the answer must take (JSON schema)' })); body.appendChild(h('pre', { class: 'dm-code', tabindex: '0', text: JSON.stringify(d.schema, null, 2) })); }
    return h('details', { class: 'dm-disclose' }, [h('summary', { text: 'What exactly is sent to Claude' }), body]);
  }
  var CHROME = {
    translate: function (input) {
      var m = /^(?:Target|Cible)\s*:\s*(.+)\n([\s\S]*)$/i.exec(input.trim());
      var target = m ? m[1].trim() : 'English', text = m ? m[2] : input;
      var codes = { english: 'en', french: 'fr', spanish: 'es', german: 'de', italian: 'it', latvian: 'lv', russian: 'ru', portuguese: 'pt', polish: 'pl', japanese: 'ja', chinese: 'zh', dutch: 'nl', ukrainian: 'uk',
        anglais: 'en', 'français': 'fr', espagnol: 'es', allemand: 'de', italien: 'it', letton: 'lv', russe: 'ru', portugais: 'pt', polonais: 'pl', japonais: 'ja', chinois: 'zh', 'néerlandais': 'nl', ukrainien: 'uk' };
      var to = codes[target.toLowerCase()] || 'en';
      return window.LanguageDetector.create().then(function (det) { return det.detect(text); }).then(function (r) {
        var from = r[0] && r[0].detectedLanguage || 'en';
        return window.Translator.create({ sourceLanguage: from, targetLanguage: to }).then(function (t) { return t.translate(text); })
          .then(function (out) { return { source_language: from, target_language: to, translation: out, notes: ['Translated on this device by Chrome\'s built-in model. No key, nothing sent.'] }; });
      });
    },
    summarise: function (input) {
      return window.Summarizer.create({ type: 'key-points', format: 'plain-text', length: 'medium' }).then(function (s) { return s.summarize(input); })
        .then(function (out) { return { summary_on_device: out, notes: 'Made by Chrome\'s built-in model (Gemini Nano) on this device. No deadlines table: the on-device model only writes plain text.' }; });
    }
  };
  function chromeHas(v) {
    if (v === 'translate') return 'Translator' in window && 'LanguageDetector' in window;
    if (v === 'summarise') return 'Summarizer' in window;
    return false;
  }

  /* ------------------------------------------------------------------ the engine */
  MLX.engines.llm = function (el, ex, ctx) {
    var d = ex.demo || {}, v = ex.variant, S = ctx.samples || {};
    var samples = d.samples || [];
    if (v === 'agent') return agent(el, ex, ctx, d);
    if (v === 'rag') return rag(el, ex, ctx, d);
    var cur = 0, photo = null, mine = null;
    var tools = h('div', { class: 'dm-tools' });
    var st = MLX.stage(el, { tools: tools });
    var pick = MLX.seg(samples.map(function (s, i) { return [String(i), s.label]; }), '0', function (i) { load(+i); }, 'Sample');
    tools.appendChild(pick);
    var inputWrap = h('div', { class: 'dm-input-wrap' });
    var label = h('label', { class: 'dm-label', text: d.input_label || 'Input' });
    var ta = h('textarea', { class: 'dm-input dm-tall', rows: '7', 'aria-label': d.input_label || 'Input' });
    var picture = h('div', { class: 'dm-picture' });
    inputWrap.appendChild(label); inputWrap.appendChild(v === 'alttext' ? picture : ta);
    var runB = MLX.btn('Run with my Claude key', 'sparkle', 'primary', run);
    var chromeB = chromeHas(v) ? MLX.btn('Run on this device (Chrome AI)', 'cpu', '', runChrome) : null;
    var resetB = MLX.btn('Show the saved answer', 'refresh', '', function () { load(cur); });
    var mineB = v === 'alttext' ? h('span', { class: 'dm-pick' }) : null;
    if (mineB) {
      mineB.appendChild(MLX.fileButton('photo', 'Use my photo', 'image', own, function (m) { st.status.set(m, 'err'); }));
    }
    var keyBox = h('div', { class: 'dm-keybox' });
    var out = h('div', { class: 'dm-out dm-answer' });
    var badge = h('p', { class: 'dm-badge' });
    var grid = h('div', { class: 'dm-llm' }, [
      h('div', { class: 'dm-col' }, [inputWrap, h('div', { class: 'dm-row' }, [runB, chromeB, mineB]), keyBox]),
      h('div', { class: 'dm-col' }, [h('div', { class: 'dm-anshead' }, [h('h4', { class: 'dm-h', text: 'Answer' }), resetB]), badge, out])]);
    st.body.appendChild(grid);
    st.body.appendChild(disclose(ex));
    function own(c) { mine = c.src; setPhoto(mine, 'Your photo'); out.textContent = ''; badge.textContent = ''; st.status.set('Your photo is open in this tab. It leaves only when you press Run, and then only to Anthropic.', 'ok'); }
    var ASK = 'It is opened in this browser and not kept. It leaves only if you press Run with your own key, and then it goes to Anthropic.';
    function keyState() {
      keyBox.textContent = '';
      runB.querySelector('span').textContent = MLX.key.has() ? 'Run with my Claude key' : 'Add a key to run it live';
    }
    keyState(); MLX.onKeyChange.push(keyState);
    function setPhoto(src, alt) { picture.textContent = ''; photo = src; picture.appendChild(h('img', { src: src, alt: alt, class: 'dm-img' })); }
    function load(i) {
      cur = i; var s = samples[i]; if (!s) return;
      if (v === 'alttext') { var p = photoFor(s.input, S); mine = null; setPhoto(MLX.asset(p.file), 'The sample photo, ' + s.label); }
      else ta.value = s.input;
      show(out, s.output);
      badge.textContent = 'Sample run: Claude\'s answer, saved ahead of time.'; badge.className = 'dm-badge';
      st.status.set('');
      ctx.ran('sample');
    }
    function run() {
      if (!MLX.key.has()) { MLX.keyPanel(keyBox, function (ok) { if (ok) keyState(); }); return; }
      var input = ta.value.trim();
      if (v !== 'alttext' && !input) { st.status.set('Type or paste something first.', 'err'); return; }
      MLX.busy(runB, true); st.status.set('Asking ' + MLX.key.model() + '...', 'busy');
      var content = v === 'alttext'
        ? toBase64(photo).then(function (b64) { return [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } }, { type: 'text', text: 'Write the alt text for this photo.' }]; })
        : Promise.resolve(input);
      var t0 = performance.now();
      content.then(function (c) {
        return MLX.claude({ max_tokens: 4000, system: d.system, messages: [{ role: 'user', content: c }],
          output_config: { effort: 'low', format: { type: 'json_schema', schema: d.schema } } });
      }).then(function (r) {
        var txt = textOf(r), val;
        try { val = JSON.parse(txt); } catch (e) { val = txt; }
        show(out, val);
        badge.textContent = 'Live run: ' + (r.model || MLX.key.model()) + ', just now, in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s.'; badge.className = 'dm-badge live';
        st.status.set(cost(r) + '.', 'ok');
        ctx.ran('live');
      }).catch(function (e) { st.status.set(MLX.err(e), 'err'); }).then(function () { MLX.busy(runB, false); });
    }
    function runChrome() {
      MLX.busy(chromeB, true); st.status.set('Starting Chrome\'s built-in model (the first run may download it)...', 'busy');
      CHROME[v](ta.value).then(function (val) {
        show(out, val); badge.textContent = 'Live run: Chrome\'s built-in AI, on this device.'; badge.className = 'dm-badge live';
        st.status.set('No key used and nothing left this device.', 'ok'); ctx.ran('live');
      }).catch(function (e) { st.status.set('Chrome\'s built-in AI did not run: ' + MLX.err(e), 'err'); }).then(function () { MLX.busy(chromeB, false); });
    }
    load(0);
    return { destroy: function () { var i = MLX.onKeyChange.indexOf(keyState); if (i >= 0) MLX.onKeyChange.splice(i, 1); },
      file: v === 'alttext' ? { kind: 'photo', note: ASK, use: own } : { kind: 'text', note: ASK, use: function (t) { ta.value = t.slice(0, 20000); out.textContent = ''; badge.textContent = ''; st.status.set('Your text is in the box. It leaves only when you press Run, and then only to Anthropic.', 'ok'); } },
      /* the recorded failure: the real input and the real answer, or the same input again with the visitor's key */
      fail: function (set) {
        if (v === 'alttext') MLX.img(MLX.asset(photoFor(set.photo, S).file)).then(function (i) { return MLX.blobUrl(MLX.tweak(i, set.how)); }).then(function (u) { setPhoto(u, 'The photo used for this test'); });
        else ta.value = set.input;
        show(out, set.output); badge.textContent = set.badge; badge.className = 'dm-badge'; st.status.set(MLX.key.has() ? 'Press Run to try it again with your key. The answer can differ each time.' : 'With your own Claude key you can run it again. The answer can differ each time.', ''); ctx.ran('sample');
      } };
  };

  /* ------------------------------------------------------------------ an agent with tools (the tools are fake and local) */
  function hash(s) { var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x; }
  var TOOLS = [
    { name: 'search_trains', description: 'Find trains between two cities on a date. Returns up to 4 options with times and prices in EUR.',
      input_schema: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' }, date: { type: 'string', description: 'YYYY-MM-DD' } }, required: ['from', 'to', 'date'], additionalProperties: false } },
    { name: 'search_hotels', description: 'Find hotels in a city for some nights under a nightly price. Returns up to 4 options.',
      input_schema: { type: 'object', properties: { city: { type: 'string' }, check_in: { type: 'string' }, nights: { type: 'integer' }, max_price: { type: 'integer', description: 'EUR per night' } }, required: ['city', 'check_in', 'nights', 'max_price'], additionalProperties: false } },
    { name: 'get_weather', description: 'Forecast for a place, date and time window.',
      input_schema: { type: 'object', properties: { place: { type: 'string' }, date: { type: 'string' }, hours: { type: 'string', description: 'for example 07:00 to 09:00' } }, required: ['place', 'date'], additionalProperties: false } },
    { name: 'check_calendar', description: 'The user\'s own calendar for a date: busy times.',
      input_schema: { type: 'object', properties: { date: { type: 'string' } }, required: ['date'], additionalProperties: false } },
    { name: 'find_restaurants', description: 'Restaurants near a place, with cuisine, price and free tables at a time.',
      input_schema: { type: 'object', properties: { near: { type: 'string' }, cuisine: { type: 'string' }, date: { type: 'string' }, time: { type: 'string' } }, required: ['near'], additionalProperties: false } },
    { name: 'add_event', description: 'Add an event to the user\'s calendar. Only when the user asked for it and there is no clash.',
      input_schema: { type: 'object', properties: { title: { type: 'string' }, date: { type: 'string' }, time: { type: 'string' } }, required: ['title', 'date', 'time'], additionalProperties: false } }
  ];
  var AGENT_SYSTEM = 'You are a planning assistant with five tools: get_weather, search_trains, check_calendar, find_restaurants and add_event. ' +
    'The tools are a demo and return made-up data. Check facts with tools instead of guessing, one step at a time, and stop when you can answer. ' +
    'You have no booking or payment tool. Never call add_event when there is a clash or the user did not ask for a calendar entry: say what needs their confirmation instead. ' +
    'Before each tool call, say in one short sentence why. End with a short, practical answer.';
  function runTool(name, a) {
    var k = hash(JSON.stringify(a));
    if (name === 'search_trains') return { options: [0, 1, 2, 3].map(function (i) { var dep = 6 + i * 3 + (k >>> i) % 2; var dur = 2 + (k >>> (i + 2)) % 4; return { train: 'FX ' + (100 + (k + i * 37) % 900), depart: dep + ':' + ((k >>> i) % 2 ? '15' : '45'), arrive: (dep + dur) + ':' + ((k >>> i) % 2 ? '05' : '30'), price_eur: 29 + (k >>> (i * 2)) % 70, changes: (k >>> i) % 3 === 0 ? 1 : 0 }; }) };
    if (name === 'search_hotels') return { options: ['Hotel Lumen', 'Canal House', 'The Quiet Fox', 'Station Inn'].map(function (n, i) { var p = Math.max(45, (a.max_price || 120) - 10 - ((k >>> i) % 50)); return { name: n, price_per_night_eur: p, rating: (3.9 + ((k >>> (i + 1)) % 10) / 10).toFixed(1), minutes_from_station: 3 + (k >>> i) % 18, free_cancellation: (k >>> i) % 2 === 0 }; }) };
    if (name === 'find_restaurants') return { options: ['Green Fork', 'Lantern Kitchen', 'Little Lisbon', 'The Allotment'].map(function (n, i) { return { name: n, cuisine: i % 2 ? (a.cuisine || 'vegetarian') : 'mixed, vegetarian options', walk_minutes: 3 + (k >>> i) % 12, price: ['£', '££', '££', '£££'][i], free_tables: (k >>> i) % 3 ? ['19:00', '20:30'] : ['21:15'] }; }) };
    if (name === 'add_event') return { added: true, title: a.title, date: a.date, time: a.time, note: 'Demo calendar only: nothing real was booked.' };
    if (name === 'get_weather') return { place: a.place, date: a.date, hours: a.hours || 'all day', summary: ['sunny spells', 'light rain', 'cloudy', 'clear and cold'][k % 4], high_c: 8 + k % 14, low_c: 1 + k % 7, rain_chance: (k % 9) * 10 + '%' };
    if (name === 'check_calendar') return { date: a.date, busy: k % 3 === 0 ? [{ from: '09:00', to: '11:00', what: 'Team call' }] : [], note: 'Fictional calendar for the demo.' };
    return { error: 'Unknown tool' };
  }
  function stepView(list, s) {
    var icon = { think: 'bulb', tool: 'wrench', result: 'database', answer: 'check' }[s.kind] || 'more';
    var title = { think: 'Plans', tool: 'Calls a tool', result: 'Tool answers', answer: 'Answers' }[s.kind] || s.kind;
    list.appendChild(h('li', { class: 'dm-step ' + s.kind }, [MLX.icon(icon), h('div', {}, [h('b', { text: title + (s.tool ? ': ' + s.tool : '') }), h('p', { text: s.text })])]));
  }
  function agent(el, ex, ctx, d) {
    var samples = d.samples || [], cur = 0, alive = true;
    var tools = h('div', { class: 'dm-tools' });
    var st = MLX.stage(el, { tools: tools });
    tools.appendChild(MLX.seg(samples.map(function (s, i) { return [String(i), s.label]; }), '0', function (i) { load(+i); }, 'Sample'));
    var ta = h('textarea', { class: 'dm-input', rows: '4', 'aria-label': d.input_label || 'Your request' });
    var runB = MLX.btn('Run the agent with my key', 'sparkle', 'primary', run), keyBox = h('div', { class: 'dm-keybox' });
    var badge = h('p', { class: 'dm-badge' }), list = h('ol', { class: 'dm-steps' });
    st.body.appendChild(h('label', { class: 'dm-label', text: d.input_label || 'Your request' }));
    st.body.appendChild(ta); st.body.appendChild(h('div', { class: 'dm-row' }, [runB])); st.body.appendChild(keyBox);
    st.body.appendChild(badge); st.body.appendChild(list);
    st.body.appendChild(h('details', { class: 'dm-disclose' }, [h('summary', { text: 'The agent\'s tools (fake, local, safe)' }), h('pre', { class: 'dm-code', tabindex: '0', text: JSON.stringify(TOOLS, null, 2) })]));
    function load(i) {
      cur = i; var s = samples[i]; if (!s) return;
      ta.value = s.input; list.textContent = '';
      var steps = (s.output && s.output.steps) || [];
      var k = 0;
      (function next() { if (!alive || cur !== i || k >= steps.length) return; stepView(list, steps[k++]); setTimeout(next, MLX.reduced() ? 0 : 380); })();
      badge.textContent = 'Sample run: Claude\'s real steps, saved ahead of time.'; badge.className = 'dm-badge';
      ctx.ran('sample');
    }
    function run() {
      if (!MLX.key.has()) { MLX.keyPanel(keyBox, function () { runB.querySelector('span').textContent = 'Run the agent with my key'; }); return; }
      var q = ta.value.trim(); if (!q) { st.status.set('Write a request first.', 'err'); return; }
      MLX.busy(runB, true); list.textContent = ''; badge.textContent = 'Live run: ' + MLX.key.model() + '.'; badge.className = 'dm-badge live';
      var messages = [{ role: 'user', content: q }], turns = 0, spent = { input_tokens: 0, output_tokens: 0 }, model = MLX.key.model();
      function turn() {
        if (!alive) return null;
        if (++turns > 8) { stepView(list, { kind: 'answer', text: 'Stopped after 8 steps: a real agent needs a limit like this.' }); return null; }
        st.status.set('Step ' + turns + ': thinking...', 'busy');
        return MLX.claude({ max_tokens: 4000, system: AGENT_SYSTEM + ' Today is ' + new Date().toISOString().slice(0, 10) + '.', tools: TOOLS, messages: messages, output_config: { effort: 'medium' } })
          .then(function (r) {
            spent.input_tokens += (r.usage || {}).input_tokens || 0; spent.output_tokens += (r.usage || {}).output_tokens || 0;
            messages.push({ role: 'assistant', content: r.content });
            var results = [];
            r.content.forEach(function (b) {
              if (b.type === 'text' && b.text.trim()) stepView(list, { kind: r.stop_reason === 'tool_use' ? 'think' : 'answer', text: b.text.trim() });
              if (b.type === 'tool_use') {
                stepView(list, { kind: 'tool', tool: b.name, text: JSON.stringify(b.input) });
                var res = runTool(b.name, b.input);
                stepView(list, { kind: 'result', tool: b.name, text: JSON.stringify(res).slice(0, 400) });
                results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(res) });
              }
            });
            if (r.stop_reason === 'tool_use' && results.length) { messages.push({ role: 'user', content: results }); return turn(); }
            return null;
          });
      }
      Promise.resolve().then(turn).then(function () {
        st.status.set('Done in ' + turns + ' steps. ' + cost({ usage: spent, model: model }) + '.', 'ok'); ctx.ran('live');
      }).catch(function (e) { st.status.set(MLX.err(e), 'err'); }).then(function () { MLX.busy(runB, false); });
    }
    load(0);
    return { destroy: function () { alive = false; }, fail: function (set) {
      cur = -1; ta.value = set.input; list.textContent = ''; set.output.steps.forEach(function (x) { stepView(list, x); });
      badge.textContent = set.badge; badge.className = 'dm-badge'; ctx.ran('sample'); } };
  }

  /* ------------------------------------------------------------------ RAG: answer from a small library, with citations */
  function tokens(s) { return String(s).toLowerCase().match(/[a-z0-9À-ɏ]+/g) || []; }
  function bm25(docs, q) {
    var N = docs.length, avg = 0, df = {}, tf = docs.map(function (d) { var t = tokens(d.title + ' ' + d.text), m = {}; t.forEach(function (w) { m[w] = (m[w] || 0) + 1; }); avg += t.length; Object.keys(m).forEach(function (w) { df[w] = (df[w] || 0) + 1; }); return { m: m, n: t.length }; });
    avg /= N || 1;
    var qt = tokens(q);
    return docs.map(function (d, i) {
      var s = 0; qt.forEach(function (w) { var f = tf[i].m[w] || 0; if (!f) return; var idf = Math.log(1 + (N - df[w] + 0.5) / (df[w] + 0.5)); s += idf * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * tf[i].n / avg)); });
      return { doc: d, score: s };
    }).sort(function (a, b) { return b.score - a.score; });
  }
  function rag(el, ex, ctx, d) {
    var docs = d.docs || [], samples = d.samples || [];
    var tools = h('div', { class: 'dm-tools' });
    var st = MLX.stage(el, { tools: tools });
    tools.appendChild(MLX.seg(samples.map(function (s, i) { return [String(i), s.label]; }), '0', function (i) { load(+i); }, 'Sample question'));
    var q = h('input', { type: 'text', class: 'dm-input', 'aria-label': d.input_label || 'Your question' });
    var runB = MLX.btn('Ask with my key', 'sparkle', 'primary', run), keyBox = h('div', { class: 'dm-keybox' });
    var lib = h('ol', { class: 'dm-library' });
    docs.forEach(function (doc) { doc._el = h('li', { 'data-id': doc.id }, [h('b', { text: '[' + doc.id + '] ' + doc.title }), h('p', { text: doc.text })]); lib.appendChild(doc._el); });
    var badge = h('p', { class: 'dm-badge' }), out = h('div', { class: 'dm-out dm-answer' });
    st.body.appendChild(h('label', { class: 'dm-label', text: d.input_label || 'Your question' }));
    st.body.appendChild(h('div', { class: 'dm-row' }, [q, runB])); st.body.appendChild(keyBox);
    st.body.appendChild(h('div', { class: 'dm-llm' }, [
      h('div', { class: 'dm-col' }, [h('h4', { class: 'dm-h', text: 'The library (' + docs.length + ' documents)' }), lib]),
      h('div', { class: 'dm-col' }, [h('h4', { class: 'dm-h', text: 'Answer' }), badge, out])]));
    st.body.appendChild(disclose(ex));
    function light(ids) { docs.forEach(function (doc) { doc._el.classList.toggle('hit', ids.indexOf(doc.id) >= 0); }); }
    function cited(val) {
      return ((val && val.citations) || []).map(function (c) { return c.id; });
    }
    function load(i) {
      var s = samples[i]; if (!s) return;
      q.value = s.input; show(out, s.output); light(cited(s.output));
      badge.textContent = 'Sample run: Claude\'s answer, saved ahead of time. Highlighted documents are the ones it cites.'; badge.className = 'dm-badge';
      ctx.ran('sample');
    }
    function run() {
      if (!MLX.key.has()) { MLX.keyPanel(keyBox, function () {}); return; }
      var question = q.value.trim(); if (!question) { st.status.set('Ask a question first.', 'err'); return; }
      var top = bm25(docs, question).slice(0, 4).filter(function (r) { return r.score > 0; });
      if (!top.length) top = docs.slice(0, 4).map(function (doc) { return { doc: doc }; });
      light(top.map(function (r) { return r.doc.id; }));
      MLX.busy(runB, true); st.status.set('Found ' + top.length + ' likely documents by keyword (BM25). Asking Claude...', 'busy');
      var context = top.map(function (r) { return '[' + r.doc.id + '] ' + r.doc.title + '\n' + r.doc.text + '\n'; }).join('\n');
      MLX.claude({ max_tokens: 3000, system: String(d.system || '').replace('the eight numbered', 'the numbered').replace('des huit passages', 'des passages'), messages: [{ role: 'user', content: context + '\n\nQuestion' + (MLX.lang === 'fr' ? ' : ' : ': ') + question }],
        output_config: { effort: 'low', format: { type: 'json_schema', schema: d.schema } } }).then(function (r) {
        var val; try { val = JSON.parse(textOf(r)); } catch (e) { val = textOf(r); }
        show(out, val); light(cited(val));
        badge.textContent = 'Live run: ' + (r.model || MLX.key.model()) + ', reading only the ' + top.length + ' documents found.'; badge.className = 'dm-badge live';
        st.status.set(cost(r) + '.', 'ok'); ctx.ran('live');
      }).catch(function (e) { st.status.set(MLX.err(e), 'err'); }).then(function () { MLX.busy(runB, false); });
    }
    load(0);
    return { fail: function (set) { q.value = set.input; show(out, set.output); light(cited(set.output)); badge.textContent = set.badge; badge.className = 'dm-badge'; ctx.ran('sample'); } };
  }
  MLX.bm25 = bm25;
})();
