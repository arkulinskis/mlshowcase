/* ml-tfjs.js: exhibits that run Hugging Face models in the browser with Transformers.js (Apache 2.0, from jsDelivr).
   Each one opens on a saved sample run (made on our PC with the same family of model, so nothing downloads), and offers
   a live run in this browser. Variants: whisper, rmbg, depth, clip, embed, sentiment, zeroshot. */
(function () {
  'use strict';
  var MLX = window.MLX, h = MLX.h;
  var TF = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1';
  var MODEL = {
    whisper: ['automatic-speech-recognition', 'Xenova/whisper-tiny.en', '41 MB'],
    depth: ['depth-estimation', 'onnx-community/depth-anything-v2-small', '27 MB'],
    clip: ['zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', '154 MB'],
    embed: ['feature-extraction', 'Xenova/all-MiniLM-L6-v2', '23 MB'],
    embedfr: ['feature-extraction', 'Xenova/multilingual-e5-small', '118 MB'],
    sentiment: ['sentiment-analysis', 'Xenova/distilbert-base-uncased-finetuned-sst-2-english', '68 MB'],
    zeroshot: ['zero-shot-classification', 'Xenova/mobilebert-uncased-mnli', '27 MB'],
    rmbg: ['background-removal', 'Xenova/modnet', '26 MB']
  };
  var pipes = {}, listeners = {};

  function tf() {
    return MLX.loadModule(TF).then(function (T) { T.env.allowLocalModels = false; return T; });
  }
  function progress(v) {
    return function (p) {
      var f = listeners[v];
      if (!f || !p) return;
      if (p.status === 'progress' && p.total) f('Downloading the model: ' + Math.round(p.loaded / 1048576) + ' of ' + Math.round(p.total / 1048576) + ' MB (' + (p.file || '').split('/').pop() + ')');
      else if (p.status === 'ready') f('Model ready. Running...');
    };
  }
  function pipe(v, onText) {
    listeners[v] = onText;
    if (pipes[v]) return pipes[v];
    var m = MODEL[v];
    pipes[v] = tf().then(function (T) {
      if (v === 'rmbg') {
        return Promise.all([T.AutoModel.from_pretrained(m[1], { dtype: 'fp32', progress_callback: progress(v) }), T.AutoProcessor.from_pretrained(m[1], { progress_callback: progress(v) })])
          .then(function (r) { return { T: T, model: r[0], processor: r[1] }; });
      }
      return T.pipeline(m[0], m[1], { progress_callback: progress(v) }).then(function (p) { return { T: T, run: p }; });
    }).catch(function (e) { delete pipes[v]; throw e; });
    return pipes[v];
  }
  /* shared with ml-labs.js (hybrid search): normalised sentence vectors */
  MLX.embed = function (texts, onText) {
    return pipe('embed', onText || function () {}).then(function (p) { return p.run(texts, { pooling: 'mean', normalize: true }); }).then(function (t) { return t.tolist(); });
  };
  function abs(url) { return new URL(url, location.href).href; }
  function savedNote(model) { return 'Sample run: ' + (model || 'the same model') + ' on our PC, saved ahead of time. Nothing downloaded.'; }
  /* the visitor's own photo or sound: checked by MLX.readFile (type, size, length), errors in the stage's status line */
  function pickButton(label, icon, kind, st, onFile) { return MLX.fileButton(kind, label, icon, onFile, function (m) { st.status.set(m, 'err'); }); }

  /* before / after slider over two images or canvases */
  function compare(beforeEl, afterEl, labels) {
    var wrap = h('div', { class: 'dm-compare' });
    var top = h('div', { class: 'dm-compare-top' }, [afterEl]);
    wrap.appendChild(beforeEl); wrap.appendChild(top);
    var range = h('input', { type: 'range', min: '0', max: '100', value: '50', class: 'dm-compare-range', 'aria-label': 'Slide between ' + labels[0] + ' and ' + labels[1] });
    var tagA = h('span', { class: 'dm-tag left', text: labels[0] }), tagB = h('span', { class: 'dm-tag right', text: labels[1] });
    wrap.appendChild(range); wrap.appendChild(tagA); wrap.appendChild(tagB);
    function set() { top.style.clipPath = 'inset(0 0 0 ' + range.value + '%)'; wrap.style.setProperty('--at', range.value + '%'); }
    range.addEventListener('input', set); set();
    return wrap;
  }
  function checker(canvas) { canvas.classList.add('dm-checker'); return canvas; }

  MLX.engines.tfjs = function (el, ex, ctx) {
    var v = ex.variant, S = ctx.samples || {};
    var alive = true;
    var make = VARIANTS[v];
    if (!make) { el.appendChild(h('p', { class: 'dm-note', text: 'This demo is not ready yet.' })); return {}; }
    var inst = make(el, ex, ctx, S, function () { return alive; }) || {};
    return { destroy: function () { alive = false; if (inst.destroy) inst.destroy(); }, file: inst.file, fail: inst.fail };
  };

  var VARIANTS = {};

  /* ------------------------------------------------------------------ whisper: speech to text */
  VARIANTS.whisper = function (el, ex, ctx, S, alive) {
    var memo = S.memo || {};
    var st = MLX.stage(el, { modes: [['sample', 'Sample clip', 'volume'], ['voice', 'My voice', 'mic']], onMode: show,
      note: 'Live runs use ' + MODEL.whisper[1] + ' (' + MODEL.whisper[2] + ', downloaded once and cached). The audio never leaves this device.' });
    var box = h('div', { class: 'dm-stack' });
    st.body.appendChild(box);
    var rec = null;
    function transcriptView(text, chunks) {
      var t = h('div', { class: 'dm-transcript' });
      if ((!chunks || !chunks.length) && memo.words && memo.words.length && text === (memo.transcript || memo.text)) {
        chunks = []; var cur = null;
        memo.words.forEach(function (w) {
          if (!cur) { cur = { timestamp: [w.s, w.e], text: '' }; chunks.push(cur); }
          cur.text += ' ' + w.w; cur.timestamp[1] = w.e;
          if (/[.!?]$/.test(w.w)) cur = null;
        });
      }
      if (chunks && chunks.length) chunks.forEach(function (c) {
        var ts = c.timestamp || [c.start, c.end];
        t.appendChild(h('p', {}, [h('span', { class: 'dm-time', text: fmt(ts[0]) }), document.createTextNode(' ' + String(c.text).trim())]));
      });
      else t.appendChild(h('p', { text: String(text || '').trim() || '(silence)' }));
      return t;
    }
    function fmt(s) { s = Math.max(0, +s || 0); var m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; }
    function runLive(getAudio, out, btn) {
      MLX.busy(btn, true); st.status.set('Loading Whisper...', 'busy');
      var t0;
      Promise.all([pipe('whisper', function (m) { st.status.set(m, 'busy'); }), getAudio()]).then(function (r) {
        st.status.set('Listening to ' + (r[1].length / 16000).toFixed(1) + ' s of audio...', 'busy');
        t0 = performance.now();
        return r[0].run(r[1], { chunk_length_s: 30, stride_length_s: 5, return_timestamps: true });
      }).then(function (res) {
        if (!alive()) return;
        out.textContent = '';
        out.appendChild(transcriptView(res.text, res.chunks));
        st.status.set('Transcribed in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s in this browser.', 'ok');
        ctx.ran('live');
      }).catch(function (e) { st.status.set('Whisper did not run: ' + MLX.err(e), 'err'); })
        .then(function () { MLX.busy(btn, false); });
    }
    function decode(buf) { return MLX.decode(buf).then(MLX.mono); }
    function show(mode) {
      stopRec(); box.textContent = ''; st.status.set('');
      if (mode === 'sample') {
        var file = memo.file || 's-memo.mp3';
        var audio = h('audio', { controls: true, preload: 'none', src: MLX.asset(file), class: 'dm-audio' });
        var out = h('div', { class: 'dm-out' });
        var b1 = MLX.btn('Show the saved transcript', 'type', 'primary', function () {
          out.textContent = '';
          out.appendChild(transcriptView(memo.transcript || memo.text, null));
          st.status.set(savedNote(memo.asr || memo.model), 'ok'); ctx.ran('sample');
        });
        var b2 = MLX.btn('Transcribe it in my browser', 'cpu', '', function () {
          runLive(function () { return fetch(MLX.asset(file)).then(function (r) { if (!r.ok) throw new Error('Clip did not load'); return r.arrayBuffer(); }).then(decode); }, out, b2);
        });
        box.appendChild(h('p', { class: 'dm-lead', text: memo.caption || 'A 20-second voice memo (spoken by a synthetic voice, so nobody real is recorded).' }));
        box.appendChild(audio); box.appendChild(h('div', { class: 'dm-row' }, [b1, b2])); box.appendChild(out);
      } else {
        var out2 = h('div', { class: 'dm-out' });
        var meter = h('div', { class: 'dm-meter' }, [h('i', {})]);
        var go = MLX.btn('Record (up to 20 s)', 'mic', 'primary', function () { rec ? finish() : start(); });
        var file2 = pickButton('Or choose an audio file', 'download', 'audio', st, function (ab) {
          runLive(function () { return Promise.resolve(MLX.mono(ab)); }, out2, file2.button);
        });
        box.appendChild(h('p', { class: 'dm-lead', text: 'Say a shopping list, a reminder or a tongue twister. Whisper writes it down with timings.' }));
        box.appendChild(h('div', { class: 'dm-row' }, [go, file2])); box.appendChild(meter); box.appendChild(out2);
        var start = function () {
          MLX.mic().then(function (stream) {
            if (!alive()) return MLX.stopStream(stream);
            var chunks = [], mr = new MediaRecorder(stream);
            var AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), an = ac.createAnalyser();
            ac.createMediaStreamSource(stream).connect(an);
            var data = new Uint8Array(an.fftSize), raf = 0;
            (function tick() { an.getByteTimeDomainData(data); var pk = 0; for (var i = 0; i < data.length; i++) pk = Math.max(pk, Math.abs(data[i] - 128)); meter.firstChild.style.transform = 'scaleX(' + Math.min(1, pk / 90).toFixed(3) + ')'; raf = requestAnimationFrame(tick); })();
            rec = { stream: stream, mr: mr, ac: ac, raf: function () { cancelAnimationFrame(raf); }, timer: setTimeout(function () { finish(); }, 20000) };
            mr.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
            mr.onstop = function () {
              var blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
              runLive(function () { return blob.arrayBuffer().then(decode); }, out2, go);
            };
            mr.start(); go.querySelector('span').textContent = 'Stop and transcribe'; go.querySelector('i').className = 'ic ic-stop';
            st.status.set('Recording... speak now.', 'busy');
          }).catch(function (e) { st.status.set(MLX.err(e), 'err'); });
        };
        var finish = function () {
          if (!rec) return;
          var r = rec; rec = null; clearTimeout(r.timer); r.raf(); r.mr.stop(); MLX.stopStream(r.stream); r.ac.close();
          meter.firstChild.style.transform = 'scaleX(0)';
          go.querySelector('span').textContent = 'Record (up to 20 s)'; go.querySelector('i').className = 'ic ic-mic';
        };
      }
    }
    function stopRec() { if (rec) { clearTimeout(rec.timer); rec.raf(); try { rec.mr.onstop = null; rec.mr.stop(); } catch (e) { /* already stopped */ } MLX.stopStream(rec.stream); rec.ac.close(); rec = null; } }
    show('sample');
    function other(ab, text) {
      stopRec(); box.textContent = ''; st.setMode('voice');
      var out = h('div', { class: 'dm-out' }), b = MLX.btn('Transcribe it again', 'cpu', '', go), src = MLX.wavUrl(ab);
      function go() { runLive(function () { return Promise.resolve(MLX.mono(ab)); }, out, b); }
      box.appendChild(h('p', { class: 'dm-lead', text: text })); box.appendChild(h('audio', { controls: true, src: src, class: 'dm-audio' })); box.appendChild(h('div', { class: 'dm-row' }, [b])); box.appendChild(out); go();
    }
    return { destroy: stopRec, file: { kind: 'audio', use: function (ab, f) { other(ab, f.name); } },
      fail: function (set) { MLX.clip(set.clip).then(function (ab) { other(ab, set.say); }).catch(function (e) { st.status.set(MLX.err(e), 'err'); }); } };
  };

  /* ------------------------------------------------------------------ image helpers for rmbg / depth */
  function drawImg(img, maxW) {
    var w = img.naturalWidth || img.width, hh = img.naturalHeight || img.height, s = Math.min(1, (maxW || 900) / w);
    var c = h('canvas', { width: Math.round(w * s), height: Math.round(hh * s), class: 'dm-canvas' });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  function imgEl(src, alt) { return h('img', { src: src, alt: alt || '', class: 'dm-img', loading: 'lazy' }); }

  /* ------------------------------------------------------------------ rmbg: remove the background */
  VARIANTS.rmbg = function (el, ex, ctx, S, alive) {
    var P = S.photos || {}, R = S.rmbg || {};
    var st = MLX.stage(el, { modes: [['sample', 'Sample photo', 'image'], ['mine', 'My photo', 'download']], onMode: show,
      note: 'Live runs use MODNet (' + MODEL.rmbg[2] + ', downloaded once and cached). Your photo stays on this device.' });
    var box = h('div', { class: 'dm-stack' }); st.body.appendChild(box);
    function cut(src, out, btn) {
      MLX.busy(btn, true); st.status.set('Loading the cut-out model...', 'busy');
      var t0;
      Promise.all([pipe('rmbg', function (m) { st.status.set(m, 'busy'); }), tf()]).then(function (r) {
        var p = r[0], T = r[1];
        return T.RawImage.fromURL(src).then(function (image) {
          t0 = performance.now();
          return p.processor(image).then(function (inp) { return p.model({ input: inp.pixel_values }); }).then(function (o) {
            var t = o.output[0].mul(255).to('uint8');
            return T.RawImage.fromTensor(t).resize(image.width, image.height).then(function (mask) { return { image: image, mask: mask }; });
          });
        });
      }).then(function (r) {
        if (!alive()) return;
        var c = h('canvas', { width: r.image.width, height: r.image.height, class: 'dm-canvas' });
        var g = c.getContext('2d');
        var src2 = r.image.rgba ? r.image.rgba() : r.image;
        var id = new ImageData(new Uint8ClampedArray(src2.data), r.image.width, r.image.height);
        for (var i = 0; i < r.mask.data.length; i++) id.data[i * 4 + 3] = r.mask.data[i];
        g.putImageData(id, 0, 0);
        var before = h('canvas', { width: r.image.width, height: r.image.height, class: 'dm-canvas' });
        before.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(src2.data), r.image.width, r.image.height), 0, 0);
        out.textContent = '';
        out.appendChild(compare(before, checker(c), ['Before', 'Cut out']));
        var dl = MLX.btn('Download the PNG', 'download', '', function () { c.toBlob(function (b) { var a = h('a', { href: URL.createObjectURL(b), download: 'cutout.png' }); document.body.appendChild(a); a.click(); a.remove(); }); });
        out.appendChild(h('div', { class: 'dm-row' }, [dl]));
        st.status.set('Cut out in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s in this browser.', 'ok');
        ctx.ran('live');
      }).catch(function (e) { st.status.set('The model did not run: ' + MLX.err(e), 'err'); })
        .then(function () { MLX.busy(btn, false); });
    }
    function show(mode) {
      box.textContent = ''; st.status.set('');
      var out = h('div', { class: 'dm-out' });
      if (mode === 'sample') {
        var p = P.cutout || { file: 's-cutout.jpg' };
        var b1 = MLX.btn('Show the saved cut-out', 'image', 'primary', function () {
          out.textContent = '';
          out.appendChild(compare(imgEl(MLX.asset(p.file), 'The sample photo'), checker(imgEl(MLX.asset(R.cutout || R.file || 's-cutout-out.png'), 'The same photo with the background removed')), ['Before', 'Cut out']));
          st.status.set(savedNote(R.model) + (p.credit ? ' Photo: ' + p.credit + '.' : ''), 'ok'); ctx.ran('sample');
        });
        var b2 = MLX.btn('Cut it out in my browser', 'cpu', '', function () { cut(abs(MLX.asset(p.file)), out, b2); });
        box.appendChild(h('div', { class: 'dm-row' }, [b1, b2])); box.appendChild(out);
        b1.click();
      } else {
        var pick = pickButton('Choose a photo', 'image', 'photo', st, function (c) { cut(c.src, out, pick.button); });
        box.appendChild(h('p', { class: 'dm-lead', text: 'A product shot, a pet or a portrait works best. The photo is read here and never uploaded.' }));
        box.appendChild(h('div', { class: 'dm-row' }, [pick])); box.appendChild(out);
      }
    }
    /* a photo that is not the sample: the visitor's own, or the sample made harder */
    function other(url) { box.textContent = ''; st.setMode('mine'); var out = h('div', { class: 'dm-out' }), b = MLX.btn('Run it again', 'cpu', '', function () { cut(url, out, b); }); box.appendChild(h('div', { class: 'dm-row' }, [b])); box.appendChild(out); cut(url, out, b); }
    function hard(set) { MLX.img(MLX.asset(set.photo)).then(function (i) { return MLX.blobUrl(MLX.tweak(i, set.how)); }).then(other).catch(function (e) { st.status.set(MLX.err(e), 'err'); }); }
    show('sample');
    return { file: { kind: 'photo', use: function (c) { other(c.src); } }, fail: hard };
  };

  /* ------------------------------------------------------------------ depth: a depth map from one photo */
  VARIANTS.depth = function (el, ex, ctx, S, alive) {
    var D = S.depth || {}, P = S.photos || {};
    var photoFile = D.photo || (P.depth && P.depth.file) || 's-depth.jpg';
    var st = MLX.stage(el, { modes: [['sample', 'Sample photo', 'image'], ['mine', 'My photo', 'download']], onMode: show,
      note: 'Live runs use Depth Anything V2 small (' + MODEL.depth[2] + ', downloaded once and cached). Your photo stays on this device.' });
    var box = h('div', { class: 'dm-stack' }); st.body.appendChild(box);
    var stopTilt = null;
    function colour(gray, w, hh) { // turn a 0..255 depth image into a warm/cool map
      var c = h('canvas', { width: w, height: hh, class: 'dm-canvas' }), g = c.getContext('2d'), id = g.createImageData(w, hh);
      for (var i = 0; i < w * hh; i++) {
        var t = gray[i] / 255;
        id.data[i * 4] = Math.round(23 + t * (226 - 23)); id.data[i * 4 + 1] = Math.round(33 + t * (85 - 33) + Math.sin(t * 3.14) * 60); id.data[i * 4 + 2] = Math.round(29 + (1 - t) * 70);
        id.data[i * 4 + 3] = 255;
      }
      g.putImageData(id, 0, 0); return c;
    }
    function grayFrom(imgOrCanvas, w, hh) {
      var c = document.createElement('canvas'); c.width = w; c.height = hh; var g = c.getContext('2d'); g.drawImage(imgOrCanvas, 0, 0, w, hh);
      var d = g.getImageData(0, 0, w, hh).data, out = new Uint8Array(w * hh);
      for (var i = 0; i < out.length; i++) out[i] = d[i * 4];
      return out;
    }
    /* parallax: shift pixels sideways by their depth as the pointer moves */
    function tilt(photo, gray, w, hh) {
      var c = h('canvas', { width: w, height: hh, class: 'dm-canvas dm-tilt', tabindex: '0', 'aria-label': 'Move the pointer over the photo to tilt it in 3D' });
      var g = c.getContext('2d');
      var src = document.createElement('canvas'); src.width = w; src.height = hh; src.getContext('2d').drawImage(photo, 0, 0, w, hh);
      var sd = src.getContext('2d').getImageData(0, 0, w, hh).data, out = g.createImageData(w, hh), od = out.data;
      var dx = 0, dy = 0, tx = 0, ty = 0, raf = 0, auto = 0;
      function frame() {
        dx += (tx - dx) * 0.15; dy += (ty - dy) * 0.15;
        for (var y = 0; y < hh; y++) for (var x = 0; x < w; x++) {
          var i = y * w + x, d = gray[i] / 255 - 0.5;
          var sx = Math.min(w - 1, Math.max(0, Math.round(x - dx * d * 26))), sy = Math.min(hh - 1, Math.max(0, Math.round(y - dy * d * 18)));
          var j = (sy * w + sx) * 4, k = i * 4;
          od[k] = sd[j]; od[k + 1] = sd[j + 1]; od[k + 2] = sd[j + 2]; od[k + 3] = 255;
        }
        g.putImageData(out, 0, 0);
        if (!c.dataset.hover && !MLX.reduced()) { auto += 0.025; tx = Math.sin(auto); ty = Math.cos(auto * 0.7) * 0.5; }
        raf = requestAnimationFrame(frame);
      }
      c.addEventListener('pointermove', function (e) { var r = c.getBoundingClientRect(); c.dataset.hover = '1'; tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ty = ((e.clientY - r.top) / r.height - 0.5) * 2; });
      c.addEventListener('pointerleave', function () { delete c.dataset.hover; });
      frame();
      stopTilt = function () { cancelAnimationFrame(raf); };
      return c;
    }
    function present(out, photo, gray, w, hh, note, mode) {
      if (stopTilt) { stopTilt(); stopTilt = null; }
      out.textContent = '';
      var map = colour(gray, w, hh);
      var view = h('div', {});
      var seg = MLX.seg([['map', 'Depth map'], ['tilt', '3D tilt']], 'map', function (k) {
        if (stopTilt) { stopTilt(); stopTilt = null; }
        view.textContent = '';
        view.appendChild(k === 'map' ? compare(drawImg(photo, w), map, ['Photo', 'Depth (warm = near)']) : tilt(photo, gray, w, hh));
      }, 'View');
      view.appendChild(compare(drawImg(photo, w), map, ['Photo', 'Depth (warm = near)']));
      out.appendChild(h('div', { class: 'dm-row' }, [seg])); out.appendChild(view);
      st.status.set(note, 'ok'); ctx.ran(mode);
    }
    function liveDepth(src, out, btn) {
      MLX.busy(btn, true); st.status.set('Loading Depth Anything...', 'busy');
      var t0, photo;
      Promise.all([pipe('depth', function (m) { st.status.set(m, 'busy'); }), MLX.img(src)]).then(function (r) {
        photo = r[1]; t0 = performance.now(); return r[0].run(src);
      }).then(function (res) {
        if (!alive()) return;
        var d = res.depth, s = Math.min(1, 640 / photo.naturalWidth), w = Math.round(photo.naturalWidth * s), hh = Math.round(photo.naturalHeight * s);
        var c = document.createElement('canvas'); c.width = d.width; c.height = d.height;
        var g = c.getContext('2d'), id = g.createImageData(d.width, d.height);
        for (var i = 0; i < d.width * d.height; i++) { var val = d.data[i * d.channels]; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = val; id.data[i * 4 + 3] = 255; }
        g.putImageData(id, 0, 0);
        present(out, photo, grayFrom(c, w, hh), w, hh, 'Depth estimated in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s in this browser.', 'live');
      }).catch(function (e) { st.status.set('The model did not run: ' + MLX.err(e), 'err'); })
        .then(function () { MLX.busy(btn, false); });
    }
    function show(mode) {
      if (stopTilt) { stopTilt(); stopTilt = null; }
      box.textContent = ''; st.status.set('');
      var out = h('div', { class: 'dm-out' });
      if (mode === 'sample') {
        var b1 = MLX.btn('Show the saved depth map', 'layers', 'primary', function () {
          MLX.busy(b1, true);
          Promise.all([MLX.img(MLX.asset(photoFile)), MLX.img(MLX.asset(D.map || 's-depth-map.png'))]).then(function (r) {
            if (!alive()) return;
            var s = Math.min(1, 640 / r[0].naturalWidth), w = Math.round(r[0].naturalWidth * s), hh = Math.round(r[0].naturalHeight * s);
            present(out, r[0], grayFrom(r[1], w, hh), w, hh, savedNote(D.model), 'sample');
          }).catch(function (e) { st.status.set(MLX.err(e), 'err'); }).then(function () { MLX.busy(b1, false); });
        });
        var b2 = MLX.btn('Estimate it in my browser', 'cpu', '', function () { liveDepth(abs(MLX.asset(photoFile)), out, b2); });
        box.appendChild(h('div', { class: 'dm-row' }, [b1, b2])); box.appendChild(out);
        b1.click();
      } else {
        var pick = pickButton('Choose a photo', 'image', 'photo', st, function (c) { liveDepth(c.src, out, pick.button); });
        box.appendChild(h('p', { class: 'dm-lead', text: 'Rooms, streets and portraits with a clear foreground work best.' }));
        box.appendChild(h('div', { class: 'dm-row' }, [pick])); box.appendChild(out);
      }
    }
    /* a photo that is not the sample: the visitor's own, or the sample made harder */
    function other(url) { if (stopTilt) { stopTilt(); stopTilt = null; } box.textContent = ''; st.setMode('mine'); var out = h('div', { class: 'dm-out' }), b = MLX.btn('Run it again', 'cpu', '', function () { liveDepth(url, out, b); }); box.appendChild(h('div', { class: 'dm-row' }, [b])); box.appendChild(out); liveDepth(url, out, b); }
    function hard(set) { MLX.img(MLX.asset(set.photo)).then(function (i) { return MLX.blobUrl(MLX.tweak(i, set.how)); }).then(other).catch(function (e) { st.status.set(MLX.err(e), 'err'); }); }
    show('sample');
    return { destroy: function () { if (stopTilt) stopTilt(); }, file: { kind: 'photo', use: function (c) { other(c.src); } }, fail: hard };
  };

  /* ------------------------------------------------------------------ clip: sort photos by words you choose */
  VARIANTS.clip = function (el, ex, ctx, S, alive) {
    var C = S.clip || { labels: [], photos: [] };
    var st = MLX.stage(el, { note: 'Saved scores come from ' + (C.model || 'CLIP') + ' on our PC. Live runs use ' + MODEL.clip[1] + ' (' + MODEL.clip[2] + ', downloaded once). Photos stay on this device.' });
    var labels = h('input', { type: 'text', class: 'dm-input', value: (C.labels || []).join(', '), 'aria-label': 'Folders, separated by commas' });
    var runB = MLX.btn('Sort with my folders', 'cpu', 'primary', live);
    var addB = pickButton('Add my photo', 'image', 'photo', st, function (c) { extra.push({ file: c.src, mine: true }); live(); });
    var extra = [], only = false;
    st.body.appendChild(h('label', { class: 'dm-label', text: 'Folders (any words, comma separated)' }));
    st.body.appendChild(h('div', { class: 'dm-row' }, [labels, runB, addB]));
    var grid = h('div', { class: 'dm-photogrid' }); st.body.appendChild(grid);
    function tile(src, probs, mine) {
      var keys = Object.keys(probs || {}).sort(function (a, b) { return probs[b] - probs[a]; });
      var best = keys[0];
      var bars = h('div', { class: 'dm-mini' });
      MLX.bars(bars, keys.slice(0, 3).map(function (k, i) { return { label: k, value: probs[k], hot: i === 0 }; }));
      return h('figure', { class: 'dm-photo' }, [imgEl(mine ? src : MLX.asset(src), best ? 'Sorted into ' + best : 'Photo'), h('figcaption', {}, [h('b', { text: best ? 'Folder: ' + best : 'Not sorted yet' }), bars])]);
    }
    function sample() {
      grid.textContent = '';
      (C.photos || []).forEach(function (p) { grid.appendChild(tile(p.file, p.probs)); });
      st.status.set(savedNote(C.model) + ' Change the folders and press Sort to run it live.', 'ok');
    }
    function live() {
      var labs = labels.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 8);
      if (labs.length < 2) { st.status.set('Give at least two folders, separated by commas.', 'err'); return; }
      MLX.busy(runB, true); st.status.set('Loading CLIP...', 'busy');
      var list = only ? extra : (C.photos || []).map(function (p) { return { file: p.file }; }).concat(extra);
      var t0;
      pipe('clip', function (m) { st.status.set(m, 'busy'); }).then(function (p) {
        t0 = performance.now(); grid.textContent = '';
        return list.reduce(function (chain, item, i) {
          return chain.then(function () {
            if (!alive()) return;
            st.status.set('Looking at photo ' + (i + 1) + ' of ' + list.length + '...', 'busy');
            return p.run(item.mine ? item.file : abs(MLX.asset(item.file)), labs.map(function (l) { return 'a photo of ' + l; })).then(function (res) {
              var probs = {}; res.forEach(function (r) { probs[r.label.replace(/^a photo of /, '')] = r.score; });
              grid.appendChild(tile(item.file, probs, item.mine));
            });
          });
        }, Promise.resolve());
      }).then(function () {
        if (!alive()) return;
        st.status.set('Sorted ' + list.length + ' photos in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s in this browser. No training, just the words you typed.', 'ok');
        ctx.ran('live');
      }).catch(function (e) { st.status.set('CLIP did not run: ' + MLX.err(e), 'err'); }).then(function () { MLX.busy(runB, false); });
    }
    sample(); ctx.ran('sample');
    return { file: { kind: 'photo', use: function (c) { only = false; extra.push({ file: c.src, mine: true }); live(); } },
      fail: function (set) { labels.value = set.labels; only = true; Promise.all(set.photos.map(function (p) { return MLX.img(MLX.asset(p)).then(function (i) { return MLX.blobUrl(MLX.tweak(i, set.how)); }); })).then(function (u) { extra = u.map(function (x) { return { file: x, mine: true }; }); live(); }).catch(function (e) { st.status.set(MLX.err(e), 'err'); }); } };
  };

  /* ------------------------------------------------------------------ embed: search notes by meaning */
  VARIANTS.embed = function (el, ex, ctx, S, alive) {
    var EM = MLX.lang === 'fr' ? 'embedfr' : 'embed', PRE = EM === 'embedfr' ? ['passage: ', 'query: '] : ['', ''], N = (EM === 'embedfr' ? S.notes_fr : S.notes) || { items: [], queries: [] };
    var st = MLX.stage(el, { note: 'Saved results come from ' + (N.model || 'all-MiniLM-L6-v2') + '. Live search uses ' + MODEL[EM][1] + ' (' + MODEL[EM][2] + ') in this browser.' });
    var q = h('input', { type: 'search', class: 'dm-input', placeholder: 'Search the notes in your own words', 'aria-label': 'Search the notes' });
    var go = MLX.btn('Search by meaning', 'search', 'primary', function () { live(q.value); });
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') live(q.value); });
    var chips = h('div', { class: 'dm-chips' });
    (N.queries || []).forEach(function (x) { chips.appendChild(h('button', { type: 'button', class: 'dm-chip', text: x.q, onclick: function () { q.value = x.q; saved(x); } })); });
    st.body.appendChild(h('div', { class: 'dm-row' }, [q, go]));
    st.body.appendChild(h('p', { class: 'dm-faint', text: 'Try a saved search:' })); st.body.appendChild(chips);
    var cols = h('div', { class: 'dm-two' });
    var kw = h('div', { class: 'dm-col' }), mn = h('div', { class: 'dm-col' });
    cols.appendChild(kw); cols.appendChild(mn); st.body.appendChild(cols);
    var noteById = {}; (N.items || []).forEach(function (n) { noteById[n.id] = n; });
    var vecs = null;
    function keyword(text) {
      var words = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(function (w) { return w.length > 2; });
      return (N.items || []).filter(function (n) { var t = n.text.toLowerCase(); return words.some(function (w) { return t.indexOf(w) >= 0; }); }).slice(0, 4);
    }
    function list(col, title, rows, emptyText) {
      col.textContent = '';
      col.appendChild(h('h4', { class: 'dm-h', text: title }));
      if (!rows.length) { col.appendChild(h('p', { class: 'dm-empty-line', text: emptyText })); return; }
      rows.forEach(function (r) {
        col.appendChild(h('div', { class: 'dm-note-row' }, [h('p', { text: r.note.text }), h('span', { class: 'dm-faint', text: (r.note.tag ? r.note.tag + ' · ' : '') + (r.score != null ? 'match ' + Math.round(r.score * 100) + '%' : 'word match') })]));
      });
    }
    function both(text, top) {
      list(kw, 'Keyword search', keyword(text).map(function (n) { return { note: n }; }), 'No note contains those words.');
      list(mn, 'Search by meaning', top, 'Nothing close.');
    }
    function saved(x) {
      both(x.q, (x.top || []).map(function (t) { return { note: noteById[t.id] || { text: t.id }, score: t.score }; }).slice(0, 4));
      st.status.set(savedNote(N.model), 'ok'); ctx.ran('sample');
    }
    function live(text) {
      text = (text || '').trim();
      if (!text) { st.status.set('Type something to search for.', 'err'); return; }
      MLX.busy(go, true); st.status.set('Loading the embedding model...', 'busy');
      pipe(EM, function (m) { st.status.set(m, 'busy'); }).then(function (p) {
        var notes = N.items || [];
        var first = vecs ? Promise.resolve(vecs) : p.run(notes.map(function (n) { return PRE[0] + n.text; }), { pooling: 'mean', normalize: true }).then(function (t) { vecs = t.tolist(); return vecs; });
        return Promise.all([first, p.run([PRE[1] + text], { pooling: 'mean', normalize: true })]).then(function (r) {
          var qv = r[1].tolist()[0];
          return r[0].map(function (v, i) { var s = 0; for (var k = 0; k < v.length; k++) s += v[k] * qv[k]; return { note: notes[i], score: s }; })
            .sort(function (a, b) { return b.score - a.score; }).slice(0, 4);
        });
      }).then(function (top) {
        if (!alive()) return;
        both(text, top);
        st.status.set('Each note became 384 numbers; the closest ones to your question win. All in this browser.', 'ok');
        ctx.ran('live');
      }).catch(function (e) { st.status.set('The model did not run: ' + MLX.err(e), 'err'); }).then(function () { MLX.busy(go, false); });
    }
    if (N.queries && N.queries[0]) { q.value = N.queries[0].q; saved(N.queries[0]); }
    return { file: { kind: 'text', say: 'A text file with one note per line, up to 200 KB and 300 lines.', use: function (t) {
        var lines = t.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 300);
        if (lines.length < 2) { st.status.set('Put one note on each line: this file has only one.', 'err'); return; }
        N = { model: N.model, queries: [], items: lines.map(function (x, i) { return { id: 'f' + i, text: x.slice(0, 1000) }; }) }; vecs = null; chips.textContent = '';
        if (chips.previousSibling) chips.previousSibling.textContent = ''; st.status.set(lines.length + ' of your notes are open. Now ask something.', 'ok'); q.value = ''; kw.textContent = ''; mn.textContent = ''; q.focus(); } },
      fail: function (set) { q.value = set.q; live(set.q); } };
  };

  /* ------------------------------------------------------------------ sentiment: triage reviews */
  VARIANTS.sentiment = function (el, ex, ctx, S, alive) {
    var Rv = S.reviews || { items: [] };
    var st = MLX.stage(el, { note: 'Saved scores come from ' + (Rv.model || 'DistilBERT SST-2') + '. Live runs use the same model in this browser (' + MODEL.sentiment[2] + ').' });
    var ta = h('textarea', { class: 'dm-input', rows: '3', 'aria-label': 'Your review', placeholder: 'Paste or write a review: "Delivery was late but the soup was still hot and lovely."' });
    var go = MLX.btn('Read the mood', 'cpu', 'primary', function () { live(ta.value); });
    var mine = h('div', { class: 'dm-out' });
    st.body.appendChild(ta); st.body.appendChild(h('div', { class: 'dm-row' }, [go])); st.body.appendChild(mine);
    var piles = h('div', { class: 'dm-two' });
    st.body.appendChild(h('h4', { class: 'dm-h', text: 'Twelve reviews, sorted before you arrived' }));
    st.body.appendChild(piles);
    function row(text, label, score) {
      var neg = /neg/i.test(label);
      return h('div', { class: 'dm-review ' + (neg ? 'neg' : 'pos') }, [h('p', { text: text }), h('span', { class: 'dm-pill', text: (neg ? 'Needs a reply' : 'Happy') + ' · ' + Math.round(score * 100) + '%' })]);
    }
    var items = (Rv.items || []).slice().sort(function (a, b) { return (/neg/i.test(b.label) ? b.score : -b.score) - (/neg/i.test(a.label) ? a.score : -a.score); });
    var negs = items.filter(function (i) { return /neg/i.test(i.label); }), poss = items.filter(function (i) { return !/neg/i.test(i.label); });
    var c1 = h('div', { class: 'dm-col' }, [h('h4', { class: 'dm-h', text: 'Reply first (' + negs.length + ')' })]), c2 = h('div', { class: 'dm-col' }, [h('h4', { class: 'dm-h', text: 'Happy customers (' + poss.length + ')' })]);
    negs.forEach(function (i) { c1.appendChild(row(i.text, i.label, i.score)); });
    poss.forEach(function (i) { c2.appendChild(row(i.text, i.label, i.score)); });
    piles.appendChild(c1); piles.appendChild(c2);
    st.status.set(savedNote(Rv.model), 'ok'); ctx.ran('sample');
    function live(text) {
      text = (text || '').trim();
      if (!text) { st.status.set('Write or paste a review first.', 'err'); return; }
      MLX.busy(go, true); st.status.set('Loading the model...', 'busy');
      pipe('sentiment', function (m) { st.status.set(m, 'busy'); }).then(function (p) { return p.run(text); }).then(function (res) {
        if (!alive()) return;
        var r = res[0]; mine.textContent = '';
        mine.appendChild(row(text, r.label, r.score));
        st.status.set('Read in this browser. Mixed reviews land near 50%: that is the model being honest, not broken.', 'ok');
        ctx.ran('live');
      }).catch(function (e) { st.status.set('The model did not run: ' + MLX.err(e), 'err'); }).then(function () { MLX.busy(go, false); });
    }
    return { file: { kind: 'text', say: 'A text file with one review per line, up to 200 KB. The first 40 lines are read.', use: function (t) {
        var lines = t.split('\n').map(function (x) { return x.trim().slice(0, 800); }).filter(Boolean).slice(0, 40); mine.textContent = '';
        MLX.busy(go, true); st.status.set('Loading the model...', 'busy');
        pipe('sentiment', function (m) { st.status.set(m, 'busy'); }).then(function (p) { return p.run(lines); }).then(function (res) {
          if (!alive()) return;
          res.map(function (r, i) { return [lines[i], [].concat(r)[0]]; }).sort(function (a, b) { return (/neg/i.test(b[1].label) ? b[1].score : -b[1].score) - (/neg/i.test(a[1].label) ? a[1].score : -a[1].score); })
            .forEach(function (r) { mine.appendChild(row(r[0], r[1].label, r[1].score)); });
          st.status.set(lines.length + ' reviews read in this browser, the angry ones first.', 'ok'); ctx.ran('live');
        }).catch(function (e) { st.status.set('The model did not run: ' + MLX.err(e), 'err'); }).then(function () { MLX.busy(go, false); }); } },
      fail: function (set) { ta.value = set.text; live(set.text); } };
  };

  /* ------------------------------------------------------------------ zeroshot: sort an inbox into folders you name */
  VARIANTS.zeroshot = function (el, ex, ctx, S, alive) {
    var I = S.inbox || { folders: [], emails: [] };
    var st = MLX.stage(el, { note: 'Saved scores come from ' + (I.model || 'a zero-shot model') + '. Live runs use ' + MODEL.zeroshot[1] + ' (' + MODEL.zeroshot[2] + ') in this browser.' });
    var folders = (I.folders || []).map(function (f) { return f.name; });
    var fIn = h('input', { type: 'text', class: 'dm-input', value: folders.join(', '), 'aria-label': 'Folders, separated by commas' });
    var ta = h('textarea', { class: 'dm-input', rows: '3', 'aria-label': 'An email to sort', placeholder: 'Paste an email: "Hi, your parcel could not be delivered, rebook a slot here..."' });
    var go = MLX.btn('Sort this email', 'inbox', 'primary', function () { live(); });
    var mine = h('div', { class: 'dm-out' });
    st.body.appendChild(h('label', { class: 'dm-label', text: 'Folders' })); st.body.appendChild(fIn);
    st.body.appendChild(ta); st.body.appendChild(h('div', { class: 'dm-row' }, [go])); st.body.appendChild(mine);
    st.body.appendChild(h('h4', { class: 'dm-h', text: 'The sample inbox, sorted' }));
    var list = h('div', { class: 'dm-mail' }); st.body.appendChild(list);
    (I.emails || []).forEach(function (m) {
      var keys = Object.keys(m.scores || {}).sort(function (a, b) { return m.scores[b] - m.scores[a]; });
      var bars = h('div', { class: 'dm-mini' });
      MLX.bars(bars, keys.slice(0, 3).map(function (k, i) { return { label: k, value: m.scores[k], hot: i === 0 }; }));
      list.appendChild(h('details', { class: 'dm-mailrow' }, [h('summary', {}, [h('b', { text: m.subject }), h('span', { class: 'dm-pill', text: keys[0] || '' })]), h('p', { text: m.body }), bars]));
    });
    st.status.set(savedNote(I.model), 'ok'); ctx.ran('sample');
    function live() {
      var labs = fIn.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 8), text = ta.value.trim();
      if (labs.length < 2) { st.status.set('Give at least two folders.', 'err'); return; }
      if (!text) { st.status.set('Paste an email first.', 'err'); return; }
      MLX.busy(go, true); st.status.set('Loading the model...', 'busy');
      pipe('zeroshot', function (m) { st.status.set(m, 'busy'); }).then(function (p) { return p.run(text, labs, { multi_label: false }); }).then(function (res) {
        if (!alive()) return;
        mine.textContent = '';
        mine.appendChild(h('div', { class: 'dm-big' }, [h('b', { text: res.labels[0] }), h('span', { text: 'best folder' })]));
        var bars = h('div', {}); MLX.bars(bars, res.labels.map(function (l, i) { return { label: l, value: res.scores[i], hot: i === 0 }; }));
        mine.appendChild(bars);
        st.status.set('Sorted in this browser, with no examples: the model only read your folder names.', 'ok');
        ctx.ran('live');
      }).catch(function (e) { st.status.set('The model did not run: ' + MLX.err(e), 'err'); }).then(function () { MLX.busy(go, false); });
    }
    return { file: { kind: 'text', say: 'One email saved as TXT or EML, up to 200 KB.', use: function (t) { ta.value = t.slice(0, 4000); live(); } },
      fail: function (set) { ta.value = set.text; if (set.folders) fIn.value = set.folders; live(); } };
  };
})();
