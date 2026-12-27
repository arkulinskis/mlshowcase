/* ml-audio.js: the listening and speaking exhibits.
   speech: captions (Web Speech recognition), readaloud (browser voices vs a neural voice), lipsync (a face driven by audio)
   audio:  sounds (YAMNet sound alerts, MediaPipe Tasks Audio), pitch (hum to notes, YIN pitch tracking)
   samples: voices (a casting sheet of neural voices), emotion, vc (voice conversion), captions (word-timed captions) */
(function () {
  'use strict';
  var MLX = window.MLX, h = MLX.h;
  var AC = window.AudioContext || window.webkitAudioContext;
  var shared = null;
  function actx() { if (!shared || shared.state === 'closed') shared = new AC(); if (shared.state === 'suspended') shared.resume(); return shared; }

  /* word timings: from Whisper if the sample has them, else spread over the clip by word length */
  function timings(rec) {
    if (rec.words && rec.words.length) return rec.words.map(function (w) { return { w: w.w || w.word, s: +w.s || +w.start || 0, e: +w.e || +w.end || 0 }; });
    var words = String(rec.text || rec.script || '').split(/\s+/).filter(Boolean), total = 0;
    words.forEach(function (w) { total += w.length + 2; });
    var dur = Math.max(1, (rec.seconds || 10) - 0.3), t = 0.15, out = [];
    words.forEach(function (w) { var d = dur * (w.length + 2) / total; out.push({ w: w, s: t, e: t + d }); t += d; });
    return out;
  }
  function wordsSpan(list) {
    var p = h('p', { class: 'dm-karaoke' });
    list.forEach(function (x, i) { x.el = h('span', { text: x.w }); p.appendChild(x.el); if (i < list.length - 1) p.appendChild(document.createTextNode(' ')); });
    return p;
  }
  function follow(audio, list) {
    var raf = 0;
    function tick() {
      var t = audio.currentTime;
      list.forEach(function (x) { x.el.classList.toggle('on', t >= x.s && t < x.e + 0.05); x.el.classList.toggle('past', t >= x.e + 0.05); });
      if (!audio.paused) raf = requestAnimationFrame(tick);
    }
    audio.addEventListener('play', tick); audio.addEventListener('seeked', tick);
    return function () { cancelAnimationFrame(raf); };
  }
  /* sound as a WAV address that only works in this tab, so an opened file can be played back */
  MLX.wavUrl = function (ab) {
    var d = MLX.mono(ab), n = d.length, v = new DataView(new ArrayBuffer(44 + n * 2)), i;
    function w(o, t) { for (var k = 0; k < t.length; k++) v.setUint8(o + k, t.charCodeAt(k)); }
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, ab.sampleRate, true); v.setUint32(28, ab.sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    for (i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
    return URL.createObjectURL(new Blob([v], { type: 'audio/wav' }));
  };
  function player(file, label) { return h('audio', { controls: true, preload: 'none', src: MLX.asset(file), class: 'dm-audio', 'aria-label': label || 'Sample audio' }); }

  /* ================================================================== speech */
  MLX.engines.speech = function (el, ex, ctx) {
    return SPEECH[ex.variant] ? SPEECH[ex.variant](el, ex, ctx, ctx.samples || {}) : {};
  };
  var SPEECH = {};

  SPEECH.captions = function (el, ex, ctx, S) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var read = S.read || {};
    var rec = null, stopFollow = null;
    var st = MLX.stage(el, { modes: [['sample', 'Sample clip', 'volume'], ['live', 'My voice', 'mic']], onMode: show,
      note: 'Live captions use the browser\'s own speech recognition. In Chrome and Edge the audio is sent to the browser maker\'s servers to be recognised; Safari can do it on the device. For fully private captions see Whisper in the next room.' });
    var box = h('div', { class: 'dm-stack' }); st.body.appendChild(box);
    function stopRec() { if (rec) { try { rec.onend = null; rec.stop(); } catch (e) { /* not started */ } rec = null; } }
    function show(mode) {
      stopRec(); if (stopFollow) stopFollow(); box.textContent = ''; st.status.set('');
      if (mode === 'sample') {
        var list = timings(read), a = player(read.file || 's-read.mp3', 'Sample speech');
        var cap = h('div', { class: 'dm-captionbox' }, [wordsSpan(list)]);
        stopFollow = follow(a, list);
        a.addEventListener('play', function () { ctx.ran('sample'); st.status.set(read.words ? 'Word timings from Whisper, saved ahead of time.' : 'Word timings spread over the clip.', 'ok'); }, { once: true });
        box.appendChild(h('p', { class: 'dm-lead', text: 'Press play: each word lights up as it is spoken.' }));
        box.appendChild(a); box.appendChild(cap);
        return;
      }
      if (!SR) {
        box.appendChild(h('p', { class: 'dm-status err', text: 'This browser has no built-in speech recognition. Chrome, Edge and Safari do; or use the sample clip.' }));
        return;
      }
      var finalP = h('div', { class: 'dm-captions' }), interim = h('p', { class: 'dm-interim' });
      var lang = h('select', { class: 'dm-input dm-select', 'aria-label': 'Language' }, [['en-GB', 'English (UK)'], ['en-US', 'English (US)'], ['fr-FR', 'Français'], ['es-ES', 'Español'], ['de-DE', 'Deutsch'], ['it-IT', 'Italiano'], ['lv-LV', 'Latviešu']].map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
      var go = MLX.btn('Start captions', 'mic', 'primary', function () { rec ? end() : start(); });
      var copyB = MLX.btn('Copy the text', 'copy', '', function () { MLX.copy(finalP.textContent).then(function (ok) { st.status.set(ok ? 'Copied.' : 'Copy did not work here.', ok ? 'ok' : 'err'); }); });
      box.appendChild(h('div', { class: 'dm-row' }, [lang, go, copyB]));
      box.appendChild(h('div', { class: 'dm-captionbox live' }, [finalP, interim]));
      function start() {
        rec = new SR(); rec.lang = lang.value; rec.continuous = true; rec.interimResults = true;
        rec.onresult = function (e) {
          var tmp = '';
          for (var i = e.resultIndex; i < e.results.length; i++) {
            var r = e.results[i];
            if (r.isFinal) { finalP.appendChild(h('p', { text: r[0].transcript.trim() })); finalP.scrollTop = finalP.scrollHeight; }
            else tmp += r[0].transcript;
          }
          interim.textContent = tmp;
        };
        rec.onerror = function (e) { st.status.set(e.error === 'not-allowed' ? 'Microphone permission was refused.' : 'Recognition stopped: ' + e.error, 'err'); };
        rec.onend = function () { if (rec) { try { rec.start(); } catch (e) { end(); } } };
        try { rec.start(); } catch (e) { st.status.set(MLX.err(e), 'err'); rec = null; return; }
        go.querySelector('span').textContent = 'Stop'; st.status.set('Listening. Speak normally; grey words are guesses that firm up.', 'busy');
        ctx.ran('live');
      }
      function end() { stopRec(); interim.textContent = ''; go.querySelector('span').textContent = 'Start captions'; st.status.set('Stopped.', 'ok'); }
    }
    show('sample');
    return { destroy: function () { stopRec(); if (stopFollow) stopFollow(); } };
  };

  SPEECH.readaloud = function (el, ex, ctx, S) {
    var read = S.read || {}, synth = window.speechSynthesis;
    var st = MLX.stage(el, { note: 'The neural voice is Kokoro 82M, run on our PC ahead of time (it also runs on yours: see Install). The browser voices are the ones built into this device.' });
    var list = timings(read), a = player(read.file || 's-read.mp3', 'Kokoro neural voice');
    var stopFollow = follow(a, list);
    a.addEventListener('play', function () { ctx.ran('sample'); }, { once: true });
    st.body.appendChild(h('h4', { class: 'dm-h', text: 'A neural voice (Kokoro, made ahead of time)' }));
    st.body.appendChild(a); st.body.appendChild(h('div', { class: 'dm-captionbox' }, [wordsSpan(list)]));
    st.body.appendChild(h('h4', { class: 'dm-h', text: 'Your own text, with this device\'s voices' }));
    var ta = h('textarea', { class: 'dm-input', rows: '4', 'aria-label': 'Text to read aloud' });
    ta.value = read.text || 'Paste any article, recipe or letter here and press Read.';
    var voiceSel = h('select', { class: 'dm-input dm-select', 'aria-label': 'Voice' });
    var rate = h('input', { type: 'range', min: '0.6', max: '1.6', step: '0.1', value: '1', 'aria-label': 'Speed', class: 'dm-range' });
    var go = MLX.btn('Read it aloud', 'play', 'primary', speak), stopB = MLX.btn('Stop', 'stop', '', function () { if (synth) synth.cancel(); });
    var echo = h('p', { class: 'dm-karaoke dm-echo', 'aria-live': 'off' });
    st.body.appendChild(ta);
    st.body.appendChild(h('div', { class: 'dm-row' }, [voiceSel, h('label', { class: 'dm-inline' }, [document.createTextNode('Speed '), rate]), go, stopB]));
    st.body.appendChild(echo);
    function fill() {
      if (!synth) return;
      var vs = synth.getVoices(); voiceSel.textContent = '';
      vs.sort(function (x, y) { return (y.lang.indexOf('en') === 0) - (x.lang.indexOf('en') === 0); }).forEach(function (v, i) { voiceSel.appendChild(h('option', { value: String(i), text: v.name + ' (' + v.lang + ')' })); });
      voiceSel._voices = vs;
    }
    if (synth) { fill(); synth.addEventListener('voiceschanged', fill); } else { go.disabled = true; st.status.set('This browser cannot speak text aloud.', 'err'); }
    function speak() {
      if (!synth) return;
      synth.cancel();
      var text = ta.value.trim(); if (!text) { st.status.set('Type something to read.', 'err'); return; }
      var u = new SpeechSynthesisUtterance(text), vs = voiceSel._voices || [];
      if (vs[+voiceSel.value]) u.voice = vs[+voiceSel.value];
      u.rate = +rate.value;
      echo.textContent = '';
      var spans = [], re = /\S+/g, m, last = 0;
      while ((m = re.exec(text))) { if (m.index > last) echo.appendChild(document.createTextNode(text.slice(last, m.index))); var sp = h('span', { text: m[0] }); sp.dataset.i = m.index; spans.push(sp); echo.appendChild(sp); last = m.index + m[0].length; }
      u.onboundary = function (e) { spans.forEach(function (s) { var i = +s.dataset.i; s.classList.toggle('on', i === e.charIndex); if (i < e.charIndex) s.classList.add('past'); }); };
      u.onend = function () { spans.forEach(function (s) { s.classList.remove('on'); }); st.status.set('Done.', 'ok'); };
      u.onerror = function (e) { if (e.error !== 'interrupted' && e.error !== 'canceled') st.status.set('Speech stopped: ' + e.error, 'err'); };
      synth.speak(u); st.status.set('Reading with ' + (u.voice ? u.voice.name : 'the default voice') + '.', 'busy');
      ctx.ran('live');
    }
    return { destroy: function () { stopFollow(); if (synth) synth.cancel(); }, file: { kind: 'text', use: function (t) { ta.value = t.slice(0, 20000); st.status.set('Ready. Press Read it aloud.', 'ok'); } }, fail: function (set) { ta.value = set.text; speak(); } };
  };

  /* lip sync: loudness opens the jaw, the brightness of the sound picks a wide (ee) or round (oo) mouth */
  SPEECH.lipsync = function (el, ex, ctx, S) {
    var voices = (S.voices || []).slice(0, 4);
    var clips = [{ id: 'read', label: 'Narration', file: (S.read || {}).file || 's-read.mp3' }].concat(voices.map(function (v) { return { id: v.id, label: v.name, file: v.file }; }));
    var cur = clips[0], src = null, mic = null, raf = 0, an = null, audio = null;
    var tools = h('div', { class: 'dm-tools' });
    var st = MLX.stage(el, { modes: [['sample', 'Sample voice', 'volume'], ['mic', 'My voice', 'mic']], tools: tools, onMode: function (m) { stop(); if (m === 'mic') startMic(); },
      note: 'This is the simple, real-time kind of lip sync: loudness and tone drive the mouth, all in this browser. Film-quality lip sync (Wav2Lip, Rhubarb, LatentSync) is in Install.' });
    var pick = MLX.seg(clips.map(function (c) { return [c.id, c.label]; }), cur.id, function (id) { cur = clips.filter(function (c) { return c.id === id; })[0]; stop(); }, 'Voice');
    var go = MLX.btn('Play', 'play', 'primary', function () { audio && !audio.paused ? stop() : startClip(); });
    tools.appendChild(pick); tools.appendChild(go);
    var canvas = h('canvas', { width: 520, height: 360, class: 'dm-canvas', role: 'img', 'aria-label': 'A cartoon face whose mouth follows the voice' });
    var side = h('div', { class: 'dm-side' }), out = h('div', { class: 'dm-out' });
    side.appendChild(h('h4', { class: 'dm-h', text: 'What the face hears' })); side.appendChild(out);
    st.body.appendChild(h('div', { class: 'dm-cam' }, [h('div', { class: 'dm-view' }, [canvas]), side]));
    var g = canvas.getContext('2d'), sm = { open: 0, wide: 0.5, blink: 0 }, nextBlink = performance.now() + 2000;
    function connect(node) {
      var c = actx(); an = c.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.5; node.connect(an); return an;
    }
    function startClip() {
      stop();
      audio = new Audio(cur.url || MLX.asset(cur.file)); audio.crossOrigin = 'anonymous';
      var c = actx(); src = c.createMediaElementSource(audio); connect(src); an.connect(c.destination);
      audio.addEventListener('ended', function () { go.querySelector('span').textContent = 'Play'; });
      audio.play().then(function () { go.querySelector('span').textContent = 'Stop'; st.status.set('Playing ' + cur.label + '.', 'ok'); ctx.ran('sample'); loop(); })
        .catch(function (e) { st.status.set(MLX.err(e), 'err'); });
    }
    function startMic() {
      MLX.mic().then(function (s) { mic = s; connect(actx().createMediaStreamSource(s)); st.status.set('Talk, sing or hum: the face follows. Nothing is recorded.', 'ok'); ctx.ran('live'); loop(); })
        .catch(function (e) { st.status.set(MLX.err(e), 'err'); });
    }
    function stop() {
      cancelAnimationFrame(raf); raf = 0;
      if (audio) { audio.pause(); audio = null; } if (src) { try { src.disconnect(); } catch (e) { /* gone */ } src = null; }
      if (mic) { MLX.stopStream(mic); mic = null; } an = null; go.querySelector('span').textContent = 'Play'; sm.open = 0; draw();
    }
    var td = new Uint8Array(1024), fd = new Uint8Array(512);
    function loop() {
      raf = requestAnimationFrame(loop);
      if (!an) return;
      an.getByteTimeDomainData(td); an.getByteFrequencyData(fd);
      var rms = 0; for (var i = 0; i < td.length; i++) { var x = (td[i] - 128) / 128; rms += x * x; } rms = Math.sqrt(rms / td.length);
      var num = 0, den = 0; for (var k = 2; k < 200; k++) { num += k * fd[k]; den += fd[k]; }
      var centroid = den ? num / den : 0;
      sm.open += (Math.min(1, rms * 5) - sm.open) * 0.45;
      sm.wide += (Math.max(0, Math.min(1, (centroid - 18) / 40)) - sm.wide) * 0.2;
      draw();
      MLX.bars(out, [{ label: 'Loudness → jaw', value: sm.open }, { label: 'Brightness → wide mouth', value: sm.wide },
        { label: 'Shape', value: 1, text: sm.open < 0.08 ? 'closed (m, b, p)' : sm.wide > 0.6 ? 'wide (ee, s)' : sm.wide < 0.3 ? 'round (oo, w)' : 'open (ah)' }]);
    }
    function draw() {
      var W = canvas.width, H = canvas.height, now = performance.now();
      if (now > nextBlink) { sm.blink = 1; nextBlink = now + 2200 + Math.random() * 2500; }
      sm.blink *= 0.8;
      g.fillStyle = '#e8ecea'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#0f6a55'; g.beginPath(); g.ellipse(W / 2, H / 2 + 10, 150, 165, 0, 0, 6.2832); g.fill();
      g.fillStyle = '#f4d9c6'; g.beginPath(); g.ellipse(W / 2, H / 2 + 28, 128, 140, 0, 0, 6.2832); g.fill();
      [-48, 48].forEach(function (dx) {
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(W / 2 + dx, H / 2 - 10, 22, 22 * (1 - sm.blink * 0.95), 0, 0, 6.2832); g.fill();
        g.fillStyle = '#17211d'; g.beginPath(); g.ellipse(W / 2 + dx, H / 2 - 8, 10, 10 * (1 - sm.blink * 0.95), 0, 0, 6.2832); g.fill();
      });
      var mw = 34 + sm.wide * 46 - (1 - sm.wide) * 6, mo = 3 + sm.open * 46, my = H / 2 + 78;
      g.fillStyle = '#7a1f12'; g.beginPath(); g.ellipse(W / 2, my, mw, mo, 0, 0, 6.2832); g.fill();
      if (sm.open > 0.15) { g.fillStyle = '#fff'; g.fillRect(W / 2 - mw * 0.6, my - mo, mw * 1.2, Math.min(9, mo * 0.35)); }
    }
    draw();
    return { destroy: stop, file: { kind: 'audio', use: function (ab, f) { cur = { label: f.name, url: MLX.wavUrl(ab) }; startClip(); } },
      fail: function (set) { cur = { label: set.label, file: set.clip }; startClip(); } };
  };

  /* ================================================================== audio */
  MLX.engines.audio = function (el, ex, ctx) {
    return AUDIO[ex.variant] ? AUDIO[ex.variant](el, ex, ctx, ctx.samples || {}) : {};
  };
  var AUDIO = {};
  var ALIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-audio@0.10.14';
  var YAMNET = 'https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite';
  var classifier = null;
  function yamnet() {
    if (!classifier) classifier = MLX.loadModule(ALIB + '/audio_bundle.mjs').then(function (A) {
      return A.FilesetResolver.forAudioTasks(ALIB + '/wasm').then(function (fs) {
        return A.AudioClassifier.createFromOptions(fs, { baseOptions: { modelAssetPath: YAMNET }, maxResults: 5, scoreThreshold: 0.05 });
      });
    }).catch(function (e) { classifier = null; throw e; });
    return classifier;
  }
  var ALERTS = { 'Knock': 'Someone at the door', 'Doorbell': 'Someone at the door', 'Ding-dong': 'Someone at the door', 'Whistle': 'Kettle or whistle',
    'Whistling': 'Kettle or whistle', 'Baby cry, infant cry': 'Baby crying', 'Smoke detector, smoke alarm': 'Smoke alarm', 'Fire alarm': 'Smoke alarm',
    'Alarm': 'An alarm', 'Dog': 'The dog', 'Bark': 'The dog', 'Telephone bell ringing': 'Phone ringing', 'Ringtone': 'Phone ringing', 'Glass': 'Glass breaking', 'Shatter': 'Glass breaking', 'Water tap, faucet': 'A tap left running' };

  AUDIO.sounds = function (el, ex, ctx, S) {
    var clips = Array.isArray(S.sounds) ? S.sounds.map(function (c) { return { id: c.file, label: { Whistling: 'Kettle whistle', Knocking: 'Knock at the door', Music: 'Music in the kitchen', Speech: 'Someone talking' }[c.label] || c.label, file: c.file }; }) : (S.sounds && S.sounds.clips) || [
      { id: 'whistle', label: 'Kettle whistle', file: 's-snd-whistle.mp3' },
      { id: 'knock', label: 'Knock at the door', file: 's-snd-knock.mp3' },
      { id: 'music', label: 'Music in the kitchen', file: 's-snd-music.mp3' }];
    var stream = null, proc = null, srcNode = null, ring = null;
    var st = MLX.stage(el, { modes: [['sample', 'Sample sounds', 'volume'], ['live', 'Listen to my room', 'mic']], onMode: function (m) { stopMic(); show(m); },
      note: 'YAMNet knows 521 everyday sounds. It runs in this browser through MediaPipe (4 MB, downloaded once); the microphone audio is never recorded or sent.' });
    var box = h('div', { class: 'dm-stack' }); st.body.appendChild(box);
    function result(out, cats) {
      out.textContent = '';
      var alert = null;
      cats.forEach(function (c) { if (!alert && ALERTS[c.categoryName] && c.score > 0.15) alert = ALERTS[c.categoryName]; });
      out.appendChild(h('div', { class: 'dm-big' + (alert ? ' alert' : '') }, [h('b', { text: alert || (cats[0] ? cats[0].categoryName : 'Quiet') }), h('span', { text: alert ? 'alert sent to your phone (in a real app)' : 'no alert' })]));
      var b = h('div', {}); MLX.bars(b, cats.slice(0, 5).map(function (c, i) { return { label: c.categoryName, value: c.score, hot: i === 0 }; })); out.appendChild(b);
    }
    function hear(ab, out, b) {
      MLX.busy(b, true); st.status.set('Loading YAMNet...', 'busy');
      return yamnet().then(function (y) {
        var s = actx().createBufferSource(); s.buffer = ab; s.connect(actx().destination); s.start();
        var res = y.classify(MLX.mono(ab), ab.sampleRate), tally = {};
        res.forEach(function (x) { (x.classifications[0].categories || []).forEach(function (k) { tally[k.categoryName] = Math.max(tally[k.categoryName] || 0, k.score); }); });
        result(out, Object.keys(tally).map(function (k) { return { categoryName: k, score: tally[k] }; }).sort(function (a, b2) { return b2.score - a.score; }));
        st.status.set('Heard ' + ab.duration.toFixed(1) + ' s in ' + res.length + ' slices of about a second.', 'ok');
      }).catch(function (e) { st.status.set('The sound model did not load: ' + MLX.err(e), 'err'); }).then(function () { MLX.busy(b, false); });
    }
    function other(ab, label, mode) {
      stopMic(); box.textContent = ''; var out = h('div', { class: 'dm-out' }), b = MLX.btn('Listen again', 'ear', 'primary', function () { hear(ab, out, b); });
      box.appendChild(h('div', { class: 'dm-soundrow' }, [h('div', {}, [h('b', { text: label })]), b, out])); hear(ab, out, b).then(function () { ctx.ran(mode); });
    }
    function decode(file) {
      return fetch(MLX.asset(file)).then(function (r) { if (!r.ok) throw new Error('Clip did not load'); return r.arrayBuffer(); })
        .then(function (b) { return actx().decodeAudioData(b); });
    }
    function show(mode) {
      box.textContent = ''; st.status.set('');
      if (mode === 'sample') {
        clips.forEach(function (c) {
          var out = h('div', { class: 'dm-out' });
          var b = MLX.btn('Play and listen', 'ear', 'primary', function () {
            decode(c.file).then(function (ab) { return hear(ab, out, b); }).then(function () { ctx.ran('sample'); }).catch(function (e) { st.status.set(MLX.err(e), 'err'); });
          });
          box.appendChild(h('div', { class: 'dm-soundrow' }, [h('div', {}, [h('b', { text: c.label }), c.credit ? h('span', { class: 'dm-faint', text: ' · ' + c.credit }) : null]), b, out]));
        });
      } else {
        var out = h('div', { class: 'dm-out' });
        var go = MLX.btn('Start listening', 'mic', 'primary', function () { stream ? stopMic() : startMic(out, go); });
        box.appendChild(h('p', { class: 'dm-lead', text: 'Knock on the table, whistle, clap, run the tap or play music. The list updates twice a second.' }));
        box.appendChild(h('div', { class: 'dm-row' }, [go])); box.appendChild(out);
      }
    }
    function startMic(out, go) {
      MLX.busy(go, true); st.status.set('Asking for the microphone and loading YAMNet...', 'busy');
      Promise.all([yamnet(), MLX.mic()]).then(function (r) {
        stream = r[1]; var c = actx(), sr = c.sampleRate;
        srcNode = c.createMediaStreamSource(stream); proc = c.createScriptProcessor(4096, 1, 1);
        ring = new Float32Array(sr); var pos = 0, since = 0;
        proc.onaudioprocess = function (e) {
          var d = e.inputBuffer.getChannelData(0);
          for (var i = 0; i < d.length; i++) { ring[pos] = d[i]; pos = (pos + 1) % ring.length; }
          since += d.length;
          if (since >= sr / 2) {
            since = 0;
            var win = new Float32Array(ring.length); win.set(ring.subarray(pos)); win.set(ring.subarray(0, pos), ring.length - pos);
            var res = r[0].classify(win, sr);
            if (res[0]) result(out, res[0].classifications[0].categories);
          }
        };
        srcNode.connect(proc); proc.connect(c.destination);
        go.querySelector('span').textContent = 'Stop listening';
        st.status.set('Listening on this device.', 'ok'); ctx.ran('live');
      }).catch(function (e) { st.status.set(MLX.err(e), 'err'); stopMic(); }).then(function () { MLX.busy(go, false); });
    }
    function stopMic() {
      if (proc) { proc.onaudioprocess = null; try { proc.disconnect(); srcNode.disconnect(); } catch (e) { /* gone */ } proc = null; srcNode = null; }
      if (stream) { MLX.stopStream(stream); stream = null; }
      var b = box.querySelector('.dm-btn.primary span'); if (b && b.textContent === 'Stop listening') b.textContent = 'Start listening';
    }
    show('sample');
    return { destroy: stopMic, file: { kind: 'audio', use: function (ab, f) { other(ab, f.name, 'live'); } },
      fail: function (set) { MLX.clip(set.clip).then(function (ab) { other(set.secs ? cutTo(ab, set.secs) : ab, set.label, 'sample'); }).catch(function (e) { st.status.set(MLX.err(e), 'err'); }); } };
    function cutTo(ab, secs) { var n = Math.round(secs * ab.sampleRate), o = actx().createBuffer(1, n, ab.sampleRate); o.copyToChannel(MLX.mono(ab).subarray(0, n), 0); return o; }
  };

  /* ---- pitch: YIN on 2048-sample windows */
  function yin(buf, sr) {
    var n = buf.length, half = n >> 1, d = new Float32Array(half), rms = 0, tau, i;
    for (i = 0; i < n; i++) rms += buf[i] * buf[i];
    if (Math.sqrt(rms / n) < 0.012) return -1;
    for (tau = 1; tau < half; tau++) { var s = 0; for (i = 0; i < half; i++) { var x = buf[i] - buf[i + tau]; s += x * x; } d[tau] = s; }
    var run = 0; d[0] = 1;
    for (tau = 1; tau < half; tau++) { run += d[tau]; d[tau] = d[tau] * tau / (run || 1); }
    var minT = Math.floor(sr / 1000), maxT = Math.min(half - 1, Math.floor(sr / 70));
    for (tau = minT; tau < maxT; tau++) {
      if (d[tau] < 0.15) {
        while (tau + 1 < maxT && d[tau + 1] < d[tau]) tau++;
        var a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a + c - 2 * b, shift = den ? (a - c) / (2 * den) : 0;
        return sr / (tau + shift);
      }
    }
    return -1;
  }
  var NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  function midi(f) { return 69 + 12 * Math.log(f / 440) / Math.LN2; }
  function noteName(m) { m = Math.round(m); return NAMES[(m % 12 + 12) % 12] + (Math.floor(m / 12) - 1); }

  AUDIO.pitch = function (el, ex, ctx) {
    var stream = null, an = null, raf = 0, osc = [], trail = [], notes = [], curNote = null;
    var st = MLX.stage(el, { modes: [['sample', 'Sample hum', 'music'], ['live', 'My voice', 'mic']], onMode: function () { stop(); },
      note: 'Pitch tracking (YIN) is plain maths, no download: it finds how often the sound wave repeats, 30 times a second, on this device.' });
    var go = MLX.btn('Play the sample hum', 'play', 'primary', function () { running() ? stop() : (st.mode() === 'sample' ? hum() : listen()); });
    var back = MLX.btn('Play my notes back', 'music', '', playBack);
    st.bar.appendChild(go); st.bar.appendChild(back);
    st.seg && st.seg.addEventListener('click', function () { go.querySelector('span').textContent = st.mode() === 'sample' ? 'Play the sample hum' : 'Start humming'; });
    var canvas = h('canvas', { width: 720, height: 300, class: 'dm-canvas', role: 'img', 'aria-label': 'Pitch over time, on a piano roll' });
    var side = h('div', { class: 'dm-side' }), big = h('div', { class: 'dm-big' }, [h('b', { text: '-' }), h('span', { text: 'note' })]), list = h('p', { class: 'dm-notes' });
    side.appendChild(big); side.appendChild(h('h4', { class: 'dm-h', text: 'Notes written down' })); side.appendChild(list);
    st.body.appendChild(h('div', { class: 'dm-cam' }, [h('div', { class: 'dm-view' }, [canvas]), side]));
    var g = canvas.getContext('2d');
    function running() { return raf !== 0; }
    function begin(node, mode) {
      var c = actx(); an = c.createAnalyser(); an.fftSize = 2048; node.connect(an);
      trail = []; notes = []; curNote = null; list.textContent = '';
      go.querySelector('span').textContent = 'Stop'; ctx.ran(mode);
      var buf = new Float32Array(2048);
      (function loop() {
        raf = requestAnimationFrame(loop);
        an.getFloatTimeDomainData(buf);
        var f = yin(buf, c.sampleRate), m = f > 0 ? midi(f) : null;
        trail.push(m); if (trail.length > 240) trail.shift();
        if (m != null && m > 36 && m < 96) {
          var r = Math.round(m);
          big.firstChild.textContent = noteName(r); big.lastChild.textContent = Math.round(f) + ' Hz · ' + (m - r > 0 ? '+' : '') + Math.round((m - r) * 100) + ' cents';
          if (!curNote || curNote.m !== r) { curNote = { m: r, n: 1 }; } else if (++curNote.n === 6) { notes.push(r); list.textContent = notes.slice(-24).map(noteName).join(' '); }
        } else { curNote = null; big.firstChild.textContent = '-'; big.lastChild.textContent = 'silence'; }
        drawRoll();
      })();
    }
    function hum() {
      stop();
      var c = actx(), o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(), gain = c.createGain(), t = c.currentTime + 0.05;
      var tune = [60, 62, 64, 60, 60, 62, 64, 60, 64, 65, 67, 67]; // a simple round, in C
      o.type = 'triangle'; v.frequency.value = 5.5; vg.gain.value = 4; v.connect(vg); vg.connect(o.frequency);
      gain.gain.setValueAtTime(0, t);
      tune.forEach(function (n, i) {
        var at = t + i * 0.42; o.frequency.setValueAtTime(440 * Math.pow(2, (n - 69) / 12), at);
        gain.gain.setTargetAtTime(0.22, at, 0.02); gain.gain.setTargetAtTime(0.02, at + 0.34, 0.03);
      });
      gain.gain.setTargetAtTime(0, t + tune.length * 0.42, 0.05);
      o.connect(gain); gain.connect(c.destination); o.start(t); v.start(t); o.stop(t + tune.length * 0.42 + 0.3); v.stop(t + tune.length * 0.42 + 0.3);
      osc = [o, v]; o.onended = function () { setTimeout(stop, 300); };
      begin(gain, 'sample');
      st.status.set('A synthetic hum with a little vibrato, made in this browser. Watch the detector write down the notes.', 'ok');
    }
    function listen() {
      stop();
      MLX.mic().then(function (s) { stream = s; begin(actx().createMediaStreamSource(s), 'live'); st.status.set('Hum or sing one note at a time.', 'ok'); })
        .catch(function (e) { st.status.set(MLX.err(e), 'err'); });
    }
    function stop() {
      cancelAnimationFrame(raf); raf = 0;
      osc.forEach(function (o) { try { o.stop(); } catch (e) { /* stopped */ } }); osc = [];
      if (stream) { MLX.stopStream(stream); stream = null; }
      go.querySelector('span').textContent = st.mode() === 'sample' ? 'Play the sample hum' : 'Start humming';
    }
    function playBack() {
      if (!notes.length) { st.status.set('No notes yet. Play the sample or hum first.', 'err'); return; }
      var c = actx(), t = c.currentTime + 0.05;
      notes.slice(-24).forEach(function (n, i) {
        var o = c.createOscillator(), gn = c.createGain(); o.type = 'sine'; o.frequency.value = 440 * Math.pow(2, (n - 69) / 12);
        gn.gain.setValueAtTime(0, t + i * 0.3); gn.gain.linearRampToValueAtTime(0.25, t + i * 0.3 + 0.02); gn.gain.exponentialRampToValueAtTime(0.001, t + i * 0.3 + 0.28);
        o.connect(gn); gn.connect(c.destination); o.start(t + i * 0.3); o.stop(t + i * 0.3 + 0.3);
      });
      st.status.set('Your melody, cleaned up into ' + Math.min(24, notes.length) + ' notes.', 'ok');
    }
    function drawRoll() {
      var W = canvas.width, H = canvas.height, lo = 48, hi = 84, rowH = H / (hi - lo);
      g.fillStyle = '#16201c'; g.fillRect(0, 0, W, H);
      for (var m = lo; m < hi; m++) { var black = [1, 3, 6, 8, 10].indexOf(m % 12) >= 0; if (black) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(0, H - (m - lo + 1) * rowH, W, rowH); } if (m % 12 === 0) { g.fillStyle = '#93a19b'; g.font = '11px sans-serif'; g.fillText(noteName(m), 4, H - (m - lo) * rowH - 3); } }
      g.strokeStyle = '#5cc6a6'; g.lineWidth = 3; g.beginPath(); var pen = false;
      trail.forEach(function (mm, i) { var x = 30 + i * ((W - 40) / 240); if (mm == null || mm < lo || mm > hi) { pen = false; return; } var y = H - (mm - lo) * rowH; if (!pen) { g.moveTo(x, y); pen = true; } else g.lineTo(x, y); });
      g.stroke();
    }
    drawRoll();
    function other(ab) {
      stop(); var c = actx(), s = c.createBufferSource(); s.buffer = ab; s.connect(c.destination); osc = [s]; s.start(); s.onended = function () { setTimeout(stop, 200); };
      begin(s, 'live');
    }
    /* several notes at once: this pitch tracker can only answer with one */
    function chord(set) {
      stop(); var c = actx(), gain = c.createGain(), t = c.currentTime + 0.05; gain.gain.value = 0.12; gain.connect(c.destination);
      osc = set.notes.map(function (n) { var o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (n - 69) / 12); o.connect(gain); o.start(t); o.stop(t + 3); return o; });
      osc[0].onended = function () { setTimeout(stop, 200); };
      begin(gain, 'sample'); st.status.set('Playing ' + set.notes.map(noteName).join(', ') + ' together.', 'ok');
    }
    return { destroy: stop, file: { kind: 'audio', use: function (ab, f) { other(ab); st.status.set('Playing ' + f.name + '. One melody line works best.', 'ok'); } }, fail: chord };
  };

  /* ================================================================== samples (made ahead of time on a PC) */
  MLX.engines.samples = function (el, ex, ctx) {
    return SAMPLES[ex.variant] ? SAMPLES[ex.variant](el, ex, ctx, ctx.samples || {}) : {};
  };
  var SAMPLES = {};

  SAMPLES.voices = function (el, ex, ctx, S) {
    var voices = S.voices || [];
    var st = MLX.stage(el, { note: 'Every clip was spoken by Kokoro 82M (Apache 2.0) on our PC, from the text shown. It runs on a laptop CPU at faster than real time: see Install.' });
    var grid = h('div', { class: 'dm-voices' });
    voices.forEach(function (v) {
      var a = player(v.file, v.name + ' voice');
      a.addEventListener('play', function () { grid.querySelectorAll('audio').forEach(function (o) { if (o !== a) o.pause(); }); ctx.ran('sample'); });
      grid.appendChild(h('figure', { class: 'dm-voice' }, [h('figcaption', {}, [h('b', { text: v.name }), h('span', { class: 'dm-faint', text: v.accent + ' · ' + v.gender + ' · ' + v.id })]), h('p', { class: 'dm-quote', text: '"' + v.text + '"' }), a]));
    });
    if (!voices.length) grid.appendChild(h('p', { class: 'dm-faint', text: 'The voice samples are missing.' }));
    st.body.appendChild(grid);
    var synth = window.speechSynthesis;
    if (synth) {
      var ta = h('input', { type: 'text', class: 'dm-input', value: 'Your table for four is booked for seven tonight.', 'aria-label': 'Line to compare' });
      var b = MLX.btn('Hear it in this device\'s voice', 'volume', '', function () { synth.cancel(); synth.speak(new SpeechSynthesisUtterance(ta.value)); ctx.ran('live'); });
      st.body.appendChild(h('h4', { class: 'dm-h', text: 'For comparison: the voice built into your device' }));
      st.body.appendChild(h('div', { class: 'dm-row' }, [ta, b]));
    }
    return { destroy: function () { if (synth) synth.cancel(); } };
  };

  SAMPLES.emotion = function (el, ex, ctx, S) {
    var E = Array.isArray(S.emotion) ? { clips: S.emotion, text: (S.emotion[0] || {}).text, model: 'Chatterbox (Resemble AI, MIT licence), with the Heart voice as the speaker' } : S.emotion;
    var st = MLX.stage(el, { note: E && E.model ? 'Made with ' + E.model + ' on our PC, from the same line of text each time.' : 'Emotion-controlled voices need a GPU model on a PC: see Install.' });
    if (!E || !E.clips || !E.clips.length) {
      st.body.appendChild(h('p', { class: 'dm-lead', text: 'The emotion samples were not rendered for this build. Install shows how to make them on your own PC in a few minutes.' }));
      return {};
    }
    st.body.appendChild(h('p', { class: 'dm-lead', text: 'One line, ' + E.clips.length + ' settings of the emotion dial: "' + (E.text || '') + '"' }));
    var row = h('div', { class: 'dm-voices' });
    E.clips.forEach(function (c) {
      var a = player(c.file, c.label);
      a.addEventListener('play', function () { row.querySelectorAll('audio').forEach(function (o) { if (o !== a) o.pause(); }); ctx.ran('sample'); });
      var ex2 = c.exaggeration != null ? +c.exaggeration : parseFloat((/exaggeration\s*([\d.]+)/.exec(c.setting || '') || [])[1] || '0');
      var dial = h('div', {}); MLX.bars(dial, [{ label: 'Emotion dial', value: Math.min(1, ex2 / 1.2), text: ex2.toFixed(2) }]);
      row.appendChild(h('figure', { class: 'dm-voice' }, [h('figcaption', {}, [h('b', { text: c.label }), h('span', { class: 'dm-faint', text: c.setting || c.note || '' })]), dial, a]));
    });
    st.body.appendChild(row);
    return {};
  };

  SAMPLES.vc = function (el, ex, ctx, S) {
    var V = S.vc, src = V && typeof V.source === 'string' ? { file: V.source, text: V.text } : (V && V.source) || S.vc_source;
    if (V && typeof V.result === 'string') V = { model: V.model, result: { file: V.result, note: 'Timing and intonation kept; the voice now matches the Bella sample.' }, target: V.target };
    var st = MLX.stage(el, { note: V && V.model ? 'Converted with ' + V.model + ' on our PC. The target voice is a synthetic voice, so nobody real was cloned.' : 'Voice conversion runs on a PC with a GPU: see Install.' });
    var row = h('div', { class: 'dm-two' });
    if (src) {
      var a1 = player(src.file, 'The original');
      a1.addEventListener('play', function () { ctx.ran('sample'); });
      row.appendChild(h('div', { class: 'dm-col' }, [h('h4', { class: 'dm-h', text: '1. The original speaker' }), h('p', { class: 'dm-quote', text: '"' + (src.text || '') + '"' }), a1]));
    }
    if (V && V.result) {
      var a2 = player(V.result.file, 'The converted voice');
      a2.addEventListener('play', function () { ctx.ran('sample'); });
      row.appendChild(h('div', { class: 'dm-col' }, [h('h4', { class: 'dm-h', text: '2. Same words, the target voice' }), h('p', { class: 'dm-faint', text: V.result.note || 'Timing and intonation kept; only the voice changed.' }), a2]));
    } else {
      row.appendChild(h('div', { class: 'dm-col' }, [h('h4', { class: 'dm-h', text: '2. The converted voice' }), h('p', { class: 'dm-faint', text: 'Not rendered for this build: the Install tab makes it on your PC.' })]));
    }
    st.body.appendChild(row);
    if (V && V.target) { var a3 = player(V.target, 'The target voice'); st.body.appendChild(h('div', { class: 'dm-col' }, [h('h4', { class: 'dm-h', text: 'The voice it was given to copy (a synthetic voice)' }), a3])); }
    st.body.appendChild(h('p', { class: 'dm-callout', text: 'Only convert voices you have permission to use. Most countries treat a cloned voice used to deceive as fraud.' }));
    return {};
  };

  /* word-timed captions over a vertical "reel", the way short-video apps burn them in */
  SAMPLES.captions = function (el, ex, ctx, S) {
    var read = S.read || {};
    var list = timings(read), style = 'reel', raf = 0;
    var tools = h('div', { class: 'dm-tools' });
    var st = MLX.stage(el, { tools: tools, note: read.words ? 'Word timings came from Whisper on our PC; the captions are drawn live in this browser.' : 'Word timings are spread over the clip; Install shows the Whisper step that makes them exact.' });
    var a = player(read.file || 's-read.mp3', 'Narration');
    tools.appendChild(MLX.seg([['reel', 'Reel words'], ['subs', 'Subtitles'], ['karaoke', 'Karaoke']], style, function (v) { style = v; draw(); }, 'Caption style'));
    var canvas = h('canvas', { width: 360, height: 640, class: 'dm-canvas dm-reel', role: 'img', 'aria-label': 'A vertical video frame with captions' });
    st.body.appendChild(h('div', { class: 'dm-reelwrap' }, [canvas, h('div', { class: 'dm-stack' }, [a, h('p', { class: 'dm-faint', text: 'Press play. Captions in short videos lift watch time because most people scroll with the sound off.' })])]));
    var g = canvas.getContext('2d');
    a.addEventListener('play', function () { ctx.ran('sample'); tick(); });
    function tick() { draw(); if (!a.paused) raf = requestAnimationFrame(tick); }
    function draw() {
      var W = canvas.width, H = canvas.height, t = a.currentTime;
      var grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#0f6a55'); grd.addColorStop(1, '#16201c'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.08)'; for (var i = 0; i < 6; i++) { g.beginPath(); g.arc(W / 2, H * 0.34, 40 + i * 26 + (Math.sin(t * 2 + i) * 4), 0, 6.2832); g.fill(); }
      var idx = list.findIndex(function (x) { return t >= x.s && t < x.e + 0.05; });
      if (idx < 0) idx = t > 0 ? list.filter(function (x) { return x.s <= t; }).length - 1 : -1;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (style === 'reel') {
        var w = idx >= 0 ? list[idx].w.replace(/[.,!?;:]+$/, '') : '';
        g.font = '800 46px "Instrument Sans", sans-serif'; g.lineWidth = 8; g.strokeStyle = '#17211d'; g.strokeText(w.toUpperCase(), W / 2, H * 0.66);
        g.fillStyle = '#ffd34d'; g.fillText(w.toUpperCase(), W / 2, H * 0.66);
      } else {
        var start = Math.max(0, idx - (idx % 6)), chunk = list.slice(start, start + 6);
        g.font = '600 21px "Instrument Sans", sans-serif';
        var lines = [chunk.slice(0, 3), chunk.slice(3)];
        g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(16, H * 0.78, W - 32, 78);
        lines.forEach(function (ln, li) {
          var txt = ln.map(function (x) { return x.w; }).join(' '), x0 = W / 2 - g.measureText(txt).width / 2, y = H * 0.78 + 24 + li * 30;
          g.textAlign = 'left';
          ln.forEach(function (x) { var wd = g.measureText(x.w + ' ').width; g.fillStyle = style === 'karaoke' && list.indexOf(x) <= idx ? '#ffd34d' : '#ffffff'; g.fillText(x.w, x0, y); x0 += wd; });
          g.textAlign = 'center';
        });
      }
    }
    draw();
    return { destroy: function () { cancelAnimationFrame(raf); a.pause(); } };
  };
})();
