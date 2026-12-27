/* ml-cam.js: the camera exhibits, with MediaPipe Tasks Vision (Google, Apache 2.0) from jsDelivr, loaded only when a
   visitor presses a button. Every variant runs on a sample photo (IMAGE mode) or the webcam (VIDEO mode); frames never
   leave the browser. Variants: face, gesture, pose, segment, objects, airdraw, puppet, pose3d. */
(function () {
  'use strict';
  var MLX = window.MLX, h = MLX.h;
  var VER = '0.10.14';
  var LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + VER;
  var WASM = LIB + '/wasm';
  var M = 'https://storage.googleapis.com/mediapipe-models/';
  var MODELS = {
    face: M + 'face_landmarker/face_landmarker/float16/1/face_landmarker.task',
    gesture: M + 'gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
    hand: M + 'hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    pose: M + 'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    segment: M + 'image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
    objects: M + 'object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite'
  };
  var SIZE = { face: '3.8 MB', gesture: '8.4 MB', hand: '7.8 MB', pose: '5.8 MB', segment: '0.2 MB', objects: '4.6 MB' };
  var TASK = { face: 'face', puppet: 'face', gesture: 'gesture', airdraw: 'hand', pose: 'pose', pose3d: 'pose', segment: 'segment', objects: 'objects' };
  var PHOTO = { face: ['face'], puppet: ['face'], gesture: ['hand'], airdraw: ['hand'], pose: ['body'], pose3d: ['body'], segment: ['face', 'body'], objects: ['street', 'kitchen'] };
  var PHOTO_LABEL = { face: 'Portrait', hand: 'Thumbs up', body: 'Standing figure', street: 'Street', kitchen: 'Kitchen' };
  var fileset = null, tasks = {};

  function vision() { return MLX.loadModule(LIB + '/vision_bundle.mjs'); }
  function makeTask(kind, mode) {
    var key = kind + ':' + mode;
    if (tasks[key]) return tasks[key];
    tasks[key] = vision().then(function (V) {
      if (!fileset) fileset = V.FilesetResolver.forVisionTasks(WASM);
      return fileset.then(function (fs) {
        function opts(delegate) {
          var base = { baseOptions: { modelAssetPath: MODELS[kind], delegate: delegate }, runningMode: mode };
          if (kind === 'face') { base.outputFaceBlendshapes = true; base.outputFacialTransformationMatrixes = true; base.numFaces = 1; }
          if (kind === 'gesture' || kind === 'hand') base.numHands = 2;
          if (kind === 'pose') base.numPoses = 1;
          if (kind === 'segment') { base.outputConfidenceMasks = true; base.outputCategoryMask = false; }
          if (kind === 'objects') { base.scoreThreshold = 0.35; base.maxResults = 20; }
          return base;
        }
        var Cls = { face: V.FaceLandmarker, gesture: V.GestureRecognizer, hand: V.HandLandmarker, pose: V.PoseLandmarker,
          segment: V.ImageSegmenter, objects: V.ObjectDetector }[kind];
        return Cls.createFromOptions(fs, opts('GPU')).catch(function () { return Cls.createFromOptions(fs, opts('CPU')); })
          .then(function (t) { return { V: V, task: t }; });
      });
    }).catch(function (e) { delete tasks[key]; throw e; });
    return tasks[key];
  }

  function detect(kind, task, src, ts) {
    if (kind === 'face' || kind === 'hand' || kind === 'pose') return ts == null ? task.detect(src) : task.detectForVideo(src, ts);
    if (kind === 'gesture') return ts == null ? task.recognize(src) : task.recognizeForVideo(src, ts);
    if (kind === 'segment') return ts == null ? task.segment(src) : task.segmentForVideo(src, ts);
    return ts == null ? task.detect(src) : task.detectForVideo(src, ts);
  }

  /* ------------------------------------------------------------------ drawing helpers */
  var COL = { line: 'rgba(255,255,255,.85)', dot: '#e2552d', soft: 'rgba(15,106,85,.55)', ink: '#ffffff' };
  function pts(ctx, list, W, Hh, mirror, r, color) {
    ctx.fillStyle = color || COL.dot;
    for (var i = 0; i < list.length; i++) {
      var p = list[i]; var x = (mirror ? 1 - p.x : p.x) * W;
      ctx.beginPath(); ctx.arc(x, p.y * Hh, r, 0, 6.2832); ctx.fill();
    }
  }
  function links(ctx, list, conns, W, Hh, mirror, width, color) {
    ctx.strokeStyle = color || COL.line; ctx.lineWidth = width; ctx.lineCap = 'round';
    ctx.beginPath();
    for (var i = 0; i < conns.length; i++) {
      var a = list[conns[i].start], b = list[conns[i].end];
      if (!a || !b) continue;
      ctx.moveTo((mirror ? 1 - a.x : a.x) * W, a.y * Hh); ctx.lineTo((mirror ? 1 - b.x : b.x) * W, b.y * Hh);
    }
    ctx.stroke();
  }
  function angle(a, b, c) { // angle at b, degrees
    var v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
    var d = Math.sqrt((v1x * v1x + v1y * v1y) * (v2x * v2x + v2y * v2y)) || 1;
    return Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / d))) * 180 / Math.PI;
  }
  var NICE = { eyeBlinkLeft: 'Blink (left)', eyeBlinkRight: 'Blink (right)', jawOpen: 'Mouth open', mouthSmileLeft: 'Smile (left)',
    mouthSmileRight: 'Smile (right)', browInnerUp: 'Eyebrows up', browDownLeft: 'Frown (left)', browDownRight: 'Frown (right)',
    mouthPucker: 'Pucker', cheekPuff: 'Cheeks puffed', eyeWideLeft: 'Eyes wide (left)', eyeWideRight: 'Eyes wide (right)',
    mouthFunnel: 'Mouth funnel', eyeSquintLeft: 'Squint (left)', eyeSquintRight: 'Squint (right)', noseSneerLeft: 'Sneer (left)' };
  function nice(n) { return NICE[n] || n.replace(/([A-Z])/g, ' $1').replace(/^./, function (c) { return c.toUpperCase(); }).toLowerCase().replace(/^./, function (c) { return c.toUpperCase(); }); }
  var GESTURE = { Thumb_Up: ['Thumbs up', 'Yes, approve'], Thumb_Down: ['Thumbs down', 'No, reject'], Open_Palm: ['Open palm', 'Stop, pause'],
    Closed_Fist: ['Fist', 'Grab, hold'], Pointing_Up: ['Pointing up', 'Next, scroll up'], Victory: ['Victory', 'Take a photo'],
    ILoveYou: ['I love you', 'Like it'], None: ['No gesture', 'Nothing'] };

  MLX.engines.cam = function (el, ex, ctx) {
    var v = ex.variant, kind = TASK[v];
    var photos = (PHOTO[v] || ['face']).filter(function (k) { return ctx.samples.photos && ctx.samples.photos[k]; });
    var state = { mode: 'photo', photo: photos[0] || null, stream: null, raf: 0, alive: true, last: -1, reps: 0, phase: 'up',
      ink: [], drawing: false, rot: 0, mirror: false, src: null, flip: null, stroke: null };
    var tools = h('div', { class: 'dm-tools' });
    var st = MLX.stage(el, { modes: [['photo', 'Sample photo', 'image'], ['camera', 'My camera', 'camera']], tools: tools,
      onMode: function (m) { stop(); state.mode = m; state.own = null; m === 'camera' ? cam() : photo(); },
      note: 'Model: ' + (ex.tech || 'MediaPipe') + ' (' + SIZE[kind] + ', downloaded once from Google, then cached). ' +
        'Frames are processed on this device and never uploaded.' });
    if (!photos.length) { st.setMode('camera'); state.mode = 'camera'; }
    var view = h('div', { class: 'dm-view' });
    var canvas = h('canvas', { class: 'dm-canvas', width: 640, height: 480, role: 'img', 'aria-label': 'What the model sees' });
    var video = h('video', { class: 'dm-hidden', playsinline: true, muted: true });
    var empty = h('div', { class: 'dm-empty' }, [MLX.icon('camera'), h('p', { text: 'Press start to load the model.' })]);
    view.appendChild(canvas); view.appendChild(empty); view.appendChild(video);
    var side = h('div', { class: 'dm-side' });
    var title = h('h4', { class: 'dm-h', text: 'Reading' });
    var out = h('div', { class: 'dm-out' }, [h('p', { class: 'dm-faint', text: 'Results appear here.' })]);
    side.appendChild(title); side.appendChild(out);
    var grid = h('div', { class: 'dm-cam' }, [view, side]);
    st.body.appendChild(grid);
    var cx = canvas.getContext('2d');

    var photoPick = photos.length > 1 ? MLX.seg(photos.map(function (k) { return [k, PHOTO_LABEL[k] || k]; }), state.photo, function (k) { state.photo = k; state.own = null; if (state.mode === 'photo') photo(); }, 'Sample photo') : null;
    var go = MLX.btn('Start', 'play', 'primary', function () { state.mode === 'camera' ? cam() : photo(); });
    var extra = null;
    if (v === 'airdraw') extra = MLX.btn('Clear drawing', 'trash', '', function () { state.ink = []; });
    if (v === 'pose') extra = MLX.btn('Reset count', 'refresh', '', function () { state.reps = 0; state.phase = 'up'; });
    if (v === 'segment') {
      state.bg = 'blur';
      extra = MLX.seg([['blur', 'Blur'], ['wall', 'Gallery wall'], ['none', 'Mask only']], 'blur', function (b) { state.bg = b; if (state.mode === 'photo') photo(); }, 'Background');
    }
    [photoPick, go, extra].forEach(function (x) { if (x) tools.appendChild(x); });

    function fit(w, hgt) { if (canvas.width !== w || canvas.height !== hgt) { canvas.width = w; canvas.height = hgt; } }

    function photo() {
      stop();
      if (!state.photo && !state.own) return cam();
      var own = state.own, p = own || ctx.samples.photos[state.photo];
      MLX.busy(go, true); st.status.set('Loading the model (' + SIZE[kind] + ') and the photo...', 'busy');
      Promise.all([makeTask(kind, 'IMAGE'), own ? own.canvas : MLX.img(MLX.asset(p.file))]).then(function (r) {
        if (!state.alive) return;
        var t = r[0], img = r[1];
        empty.hidden = true;
        var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, scale = Math.min(1, 960 / iw);
        fit(Math.round(iw * scale), Math.round(ih * scale)); state.ink = []; state.rot = 0;
        state.mirror = false;
        var t0 = performance.now();
        var res = detect(kind, t.task, img);
        var ms = Math.round(performance.now() - t0);
        draw(t, img, res, true);
        st.status.set('Done in ' + ms + ' ms on this device. ' + (own && own.mine ? 'Your photo stayed in this browser.' : 'Photo: ' + (p.credit || 'sample') + '.'), 'ok');
        ctx.ran(own && own.mine ? 'live' : 'sample');
      }).catch(function (e) { st.status.set('The model did not load: ' + MLX.err(e) + '. Check the connection and try again.', 'err'); })
        .then(function () { MLX.busy(go, false); });
    }

    function cam() {
      stop();
      MLX.busy(go, true); st.status.set('Asking for the camera and loading the model (' + SIZE[kind] + ')...', 'busy');
      Promise.all([makeTask(kind, 'VIDEO'), MLX.camera(video)]).then(function (r) {
        if (!state.alive) { MLX.stopStream(r[1]); return; }
        state.stream = r[1]; state.mirror = true; empty.hidden = true;
        fit(video.videoWidth || 640, video.videoHeight || 480);
        st.status.set('Live. Everything stays on this device. ' + (v === 'airdraw' ? 'Pinch thumb and index finger to draw.' : v === 'pose' ? 'Step back so your whole body shows, then squat.' : ''), 'ok');
        ctx.ran('live');
        var t = r[0], frames = 0, t0 = performance.now();
        (function loop() {
          if (!state.alive || !state.stream) return;
          state.raf = requestAnimationFrame(loop);
          var now = performance.now();
          if (now - state.last < 45 || video.readyState < 2) return;
          state.last = now;
          var res;
          try { res = detect(kind, t.task, video, now); } catch (e) { st.status.set('Detection stopped: ' + MLX.err(e), 'err'); stop(); return; }
          draw(t, video, res, false);
          frames++;
          if (now - t0 > 1000) { side.setAttribute('data-fps', Math.round(frames * 1000 / (now - t0)) + ' fps'); frames = 0; t0 = now; }
        })();
      }).catch(function (e) { st.status.set(MLX.err(e), 'err'); empty.hidden = false; })
        .then(function () { MLX.busy(go, false); });
    }

    function stop() {
      cancelAnimationFrame(state.raf); state.raf = 0;
      if (state.stream) { MLX.stopStream(state.stream); state.stream = null; video.srcObject = null; }
    }

    function base(src) {
      var W = canvas.width, Hh = canvas.height;
      cx.save();
      if (state.mirror) { cx.translate(W, 0); cx.scale(-1, 1); }
      cx.drawImage(src, 0, 0, W, Hh);
      cx.restore();
    }

    function draw(t, src, res, still) {
      var W = canvas.width, Hh = canvas.height, m = state.mirror, V = t.V;
      if (v === 'segment') return segment(src, res, W, Hh);
      if (v === 'puppet') return puppet(src, res, W, Hh);
      if (v === 'pose3d') return pose3d(src, res, W, Hh, still);
      base(src);
      if (kind === 'face') {
        var lm = res.faceLandmarks && res.faceLandmarks[0];
        if (!lm) return say('No face found. Face the camera in good light.');
        links(cx, lm, V.FaceLandmarker.FACE_LANDMARKS_TESSELATION, W, Hh, m, 0.6, 'rgba(255,255,255,.45)');
        links(cx, lm, V.FaceLandmarker.FACE_LANDMARKS_LIPS, W, Hh, m, 1.6, '#e2552d');
        links(cx, lm, V.FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, W, Hh, m, 1.6, '#5cc6a6');
        links(cx, lm, V.FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE, W, Hh, m, 1.6, '#5cc6a6');
        var bs = (res.faceBlendshapes && res.faceBlendshapes[0] && res.faceBlendshapes[0].categories) || [];
        var top = bs.filter(function (c) { return c.categoryName !== '_neutral'; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 8);
        title.textContent = lm.length + ' points, ' + bs.length + ' expression scores';
        MLX.bars(out, top.map(function (c) { return { label: nice(c.categoryName), value: c.score }; }));
      } else if (kind === 'gesture' || kind === 'hand') {
        var hands = res.landmarks || [];
        hands.forEach(function (l) { links(cx, l, V.HandLandmarker.HAND_CONNECTIONS, W, Hh, m, 3); pts(cx, l, W, Hh, m, 3.5); });
        if (v === 'airdraw') return airdraw(hands, W, Hh, m);
        if (!hands.length) return say('No hand found. Hold one hand up, palm or thumb towards the camera.');
        var g = res.gestures || [];
        out.textContent = '';
        title.textContent = hands.length === 1 ? 'One hand, 21 points' : hands.length + ' hands, 21 points each';
        g.forEach(function (list, i) {
          var best = list[0] || { categoryName: 'None', score: 0 };
          var meaning = GESTURE[best.categoryName] || [best.categoryName, ''];
          var side = res.handedness && res.handedness[i] && res.handedness[i][0] ? res.handedness[i][0].categoryName : '';
          out.appendChild(h('div', { class: 'dm-big' }, [h('b', { text: meaning[0] }), h('span', { text: (side ? side + ' hand · ' : '') + Math.round(best.score * 100) + '% sure' })]));
          if (meaning[1]) out.appendChild(h('p', { class: 'dm-action', text: 'As a button: ' + meaning[1] }));
        });
      } else if (kind === 'pose') {
        var p = res.landmarks && res.landmarks[0];
        if (!p) return say('No body found. Step back so your head and knees are in view.');
        links(cx, p, V.PoseLandmarker.POSE_CONNECTIONS, W, Hh, m, 4);
        pts(cx, p, W, Hh, m, 4);
        var kl = angle(p[23], p[25], p[27]), kr = angle(p[24], p[26], p[28]);
        var knee = Math.round((kl + kr) / 2);
        var vis = Math.min(p[25].visibility || 1, p[26].visibility || 1);
        if (!still && vis > 0.5) {
          if (state.phase === 'up' && knee < 110) state.phase = 'down';
          else if (state.phase === 'down' && knee > 155) { state.phase = 'up'; state.reps++; }
        }
        var arms = (p[15].y < p[11].y && p[16].y < p[12].y) ? 'Both arms up' : (p[15].y < p[11].y || p[16].y < p[12].y) ? 'One arm up' : 'Arms down';
        title.textContent = '33 body points';
        out.textContent = '';
        out.appendChild(h('div', { class: 'dm-big' }, [h('b', { text: still ? knee + '°' : String(state.reps) }), h('span', { text: still ? 'knee angle' : (state.reps === 1 ? 'squat counted' : 'squats counted') })]));
        MLX.bars(out.appendChild(h('div', {})), [
          { label: 'Knee bend', value: Math.max(0, Math.min(1, (180 - knee) / 90)), text: knee + '°' },
          { label: 'Visible', value: vis, text: Math.round(vis * 100) + '%' }]);
        out.appendChild(h('p', { class: 'dm-action', text: arms + (still ? '. Use your camera to count squats: down below 110°, up above 155°.' : (state.phase === 'down' ? '. Now stand up.' : '. Squat down.')) }));
      } else if (kind === 'objects') {
        var dets = res.detections || [];
        var counts = {};
        cx.lineWidth = Math.max(2, W / 320); cx.font = '600 ' + Math.max(13, Math.round(W / 48)) + 'px "Instrument Sans", sans-serif';
        dets.forEach(function (d) {
          var b = d.boundingBox, c = d.categories[0];
          var x = m ? W - b.originX - b.width : b.originX;
          cx.strokeStyle = '#e2552d'; cx.strokeRect(x, b.originY, b.width, b.height);
          var label = c.categoryName + ' ' + Math.round(c.score * 100) + '%';
          var tw = cx.measureText(label).width + 10;
          cx.fillStyle = '#e2552d'; cx.fillRect(x, Math.max(0, b.originY - 22), tw, 22);
          cx.fillStyle = '#ffffff'; cx.fillText(label, x + 5, Math.max(16, b.originY - 6));
          counts[c.categoryName] = (counts[c.categoryName] || 0) + 1;
        });
        title.textContent = dets.length + (dets.length === 1 ? ' thing found' : ' things found');
        var keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
        if (!keys.length) return say('Nothing recognised. It knows 80 everyday things: people, cars, cups, dogs, chairs...');
        var max = counts[keys[0]];
        MLX.bars(out, keys.map(function (k) { return { label: k, value: counts[k] / max, text: String(counts[k]) }; }));
      }
    }

    function say(text) { out.textContent = ''; out.appendChild(h('p', { class: 'dm-faint', text: text })); }

    function airdraw(hands, W, Hh, m) {
      var l = hands[0];
      if (l) {
        var tip = l[8], th = l[4];
        var pinch = Math.hypot(tip.x - th.x, tip.y - th.y) < 0.06;
        var x = (m ? 1 - tip.x : tip.x) * W, y = tip.y * Hh;
        if (pinch) { if (!state.drawing) { state.stroke = []; state.ink.push(state.stroke); } state.stroke.push([x, y]); }
        state.drawing = pinch;
        cx.fillStyle = pinch ? '#e2552d' : '#ffffff'; cx.beginPath(); cx.arc(x, y, pinch ? 9 : 7, 0, 6.2832); cx.fill();
      } else state.drawing = false;
      cx.strokeStyle = '#e2552d'; cx.lineWidth = Math.max(5, W / 110); cx.lineJoin = 'round'; cx.lineCap = 'round';
      state.ink.forEach(function (s) { if (s.length < 2) return; cx.beginPath(); cx.moveTo(s[0][0], s[0][1]); s.forEach(function (p) { cx.lineTo(p[0], p[1]); }); cx.stroke(); });
      title.textContent = 'Index fingertip';
      out.textContent = '';
      out.appendChild(h('div', { class: 'dm-big' }, [h('b', { text: !l ? 'No hand' : state.drawing ? 'Drawing' : 'Hovering' }), h('span', { text: state.ink.length + (state.ink.length === 1 ? ' stroke' : ' strokes') })]));
      out.appendChild(h('p', { class: 'dm-action', text: state.mode === 'photo' ? 'The sample photo shows the 21 hand points. Use your camera, then pinch thumb and index finger together to draw.' : 'Pinch to draw, open to lift the pen.' }));
    }

    var maskCanvas = document.createElement('canvas'), tmp = document.createElement('canvas');
    function segment(src, res, W, Hh) {
      var masks = res.confidenceMasks || [];
      var mk = masks[masks.length - 1];
      if (!mk) { base(src); return say('No mask.'); }
      var mw = mk.width, mh = mk.height, data = mk.getAsFloat32Array();
      // which way round is the mask? the middle of a selfie is the person
      var c = 0, e = 0, nc = 0, ne = 0;
      for (var y = 0; y < mh; y += 4) for (var x = 0; x < mw; x += 4) {
        var val = data[y * mw + x], mid = Math.abs(x - mw / 2) < mw / 6 && Math.abs(y - mh * 0.55) < mh / 5;
        var edge = x < mw * 0.06 || x > mw * 0.94;
        if (mid) { c += val; nc++; } else if (edge) { e += val; ne++; }
      }
      var inv = (c / (nc || 1)) < (e / (ne || 1));
      maskCanvas.width = mw; maskCanvas.height = mh;
      var mc = maskCanvas.getContext('2d'), id = mc.createImageData(mw, mh), person = 0;
      for (var i = 0; i < data.length; i++) {
        var a = inv ? 1 - data[i] : data[i];
        if (a > 0.5) person++;
        id.data[i * 4] = 255; id.data[i * 4 + 1] = 255; id.data[i * 4 + 2] = 255; id.data[i * 4 + 3] = Math.round(a * 255);
      }
      mc.putImageData(id, 0, 0);
      if (mk.close) mk.close();
      tmp.width = W; tmp.height = Hh;
      var tc = tmp.getContext('2d');
      tc.save(); if (state.mirror) { tc.translate(W, 0); tc.scale(-1, 1); }
      tc.drawImage(src, 0, 0, W, Hh); tc.globalCompositeOperation = 'destination-in'; tc.drawImage(maskCanvas, 0, 0, W, Hh); tc.restore();
      cx.save();
      if (state.bg === 'blur') { cx.filter = 'blur(' + Math.round(W / 45) + 'px)'; if (state.mirror) { cx.translate(W, 0); cx.scale(-1, 1); } cx.drawImage(src, 0, 0, W, Hh); }
      else if (state.bg === 'wall') {
        var g = cx.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, '#dfe6e2'); g.addColorStop(1, '#b9c7c0'); cx.fillStyle = g; cx.fillRect(0, 0, W, Hh);
        cx.fillStyle = 'rgba(15,106,85,.18)'; cx.fillRect(0, Hh * 0.82, W, Hh * 0.18);
      } else { cx.fillStyle = '#17211d'; cx.fillRect(0, 0, W, Hh); }
      cx.restore();
      cx.drawImage(tmp, 0, 0);
      var share = person / data.length;
      title.textContent = 'Person mask, ' + mw + ' x ' + mh;
      MLX.bars(out, [{ label: 'Person', value: share }, { label: 'Background', value: 1 - share }]);
      out.appendChild(h('p', { class: 'dm-action', text: 'Each pixel gets a "person" score from 0 to 1; the background is swapped where the score is low.' }));
    }

    function puppet(src, res, W, Hh) {
      var bs = {};
      ((res.faceBlendshapes && res.faceBlendshapes[0] && res.faceBlendshapes[0].categories) || []).forEach(function (c) { bs[c.categoryName] = c.score; });
      var lm = res.faceLandmarks && res.faceLandmarks[0];
      cx.fillStyle = getComputedStyle(el).getPropertyValue('--c-surface-2') || '#e8ecea'; cx.fillRect(0, 0, W, Hh);
      // a small picture-in-picture of the source
      var pw = W * 0.26, ph = pw * (Hh / W);
      cx.save(); if (state.mirror) { cx.translate(W, 0); cx.scale(-1, 1); cx.drawImage(src, W - pw - 12, Hh - ph - 12, pw, ph); } else cx.drawImage(src, W - pw - 12, Hh - ph - 12, pw, ph); cx.restore();
      if (!lm) { title.textContent = 'Puppet'; return say('No face found. Face the camera in good light.'); }
      var l = lm[33], r = lm[263];
      var roll = Math.atan2(r.y - l.y, (r.x - l.x)) * (state.mirror ? -1 : 1);
      var nose = lm[1], yaw = ((nose.x - (l.x + r.x) / 2) / Math.max(0.01, Math.abs(r.x - l.x))) * (state.mirror ? -1 : 1);
      var blinkL = bs.eyeBlinkLeft || 0, blinkR = bs.eyeBlinkRight || 0, jaw = bs.jawOpen || 0;
      var smile = ((bs.mouthSmileLeft || 0) + (bs.mouthSmileRight || 0)) / 2, brow = bs.browInnerUp || 0, pucker = bs.mouthPucker || 0;
      var cxp = W * 0.42, cyp = Hh * 0.5, R = Math.min(W, Hh) * 0.34;
      cx.save(); cx.translate(cxp + yaw * R * 0.5, cyp); cx.rotate(roll);
      cx.fillStyle = '#0f6a55'; cx.beginPath(); cx.ellipse(0, 0, R * 0.92, R, 0, 0, 6.2832); cx.fill();
      cx.fillStyle = '#f4d9c6'; cx.beginPath(); cx.ellipse(0, R * 0.08, R * 0.78, R * 0.86, 0, 0, 6.2832); cx.fill();
      function eye(x, blink) {
        var open = Math.max(0.06, 1 - blink * 1.15);
        cx.fillStyle = '#ffffff'; cx.beginPath(); cx.ellipse(x, -R * 0.12, R * 0.16, R * 0.16 * open, 0, 0, 6.2832); cx.fill();
        cx.fillStyle = '#17211d'; cx.beginPath(); cx.ellipse(x + yaw * R * 0.05, -R * 0.12, R * 0.07, R * 0.07 * open, 0, 0, 6.2832); cx.fill();
      }
      eye(-R * 0.3, state.mirror ? blinkL : blinkR); eye(R * 0.3, state.mirror ? blinkR : blinkL);
      cx.strokeStyle = '#17211d'; cx.lineWidth = R * 0.05; cx.lineCap = 'round';
      var by = -R * 0.38 - brow * R * 0.14;
      cx.beginPath(); cx.moveTo(-R * 0.44, by + R * 0.02); cx.lineTo(-R * 0.16, by - brow * R * 0.05); cx.moveTo(R * 0.16, by - brow * R * 0.05); cx.lineTo(R * 0.44, by + R * 0.02); cx.stroke();
      var mw = R * (0.42 + smile * 0.22 - pucker * 0.2), mo = R * (0.04 + jaw * 0.42), my = R * 0.42;
      cx.fillStyle = '#7a1f12'; cx.beginPath(); cx.moveTo(-mw / 2, my - smile * R * 0.06);
      cx.quadraticCurveTo(0, my + mo + smile * R * 0.12, mw / 2, my - smile * R * 0.06);
      cx.quadraticCurveTo(0, my - mo * 0.25, -mw / 2, my - smile * R * 0.06); cx.fill();
      cx.fillStyle = 'rgba(226,85,45,.35)'; cx.beginPath(); cx.arc(-R * 0.5, R * 0.22, R * 0.1 + smile * R * 0.04, 0, 6.2832); cx.arc(R * 0.5, R * 0.22, R * 0.1 + smile * R * 0.04, 0, 6.2832); cx.fill();
      cx.restore();
      title.textContent = 'Expression scores driving the puppet';
      MLX.bars(out, [{ label: 'Mouth open', value: jaw }, { label: 'Smile', value: smile }, { label: 'Blink (left)', value: blinkL },
        { label: 'Blink (right)', value: blinkR }, { label: 'Eyebrows up', value: brow }, { label: 'Head turn', value: Math.min(1, Math.abs(yaw) * 2), text: Math.round(yaw * 90) + '°' }]);
    }

    function pose3d(src, res, W, Hh, still) {
      var w3 = res.worldLandmarks && res.worldLandmarks[0];
      var V = null;
      cx.fillStyle = '#17211d'; cx.fillRect(0, 0, W, Hh);
      var pw = W * 0.24, ph = pw * (Hh / W);
      cx.save(); if (state.mirror) { cx.translate(W, 0); cx.scale(-1, 1); cx.drawImage(src, W - pw - 12, 12, pw, ph); } else cx.drawImage(src, W - pw - 12, 12, pw, ph); cx.restore();
      if (!w3) { title.textContent = '3D skeleton'; return say('No body found. Step back so your whole body shows.'); }
      state.w3 = w3;
      if (still && !state.spin) { state.spin = true; spin(); }
      render3d(w3, W, Hh);
      title.textContent = '33 points in metres, centred on the hips';
      var hipW = Math.hypot(w3[23].x - w3[24].x, w3[23].z - w3[24].z), height = Math.abs(((w3[29].y + w3[30].y) / 2) - w3[0].y);
      MLX.bars(out, [{ label: 'Head to heel', value: Math.min(1, height / 2), text: height.toFixed(2) + ' m' },
        { label: 'Hip width', value: Math.min(1, hipW / 0.6), text: (hipW * 100).toFixed(0) + ' cm' },
        { label: 'Lean (forward +)', value: Math.min(1, Math.abs(w3[0].z) / 0.5), text: (-w3[0].z * 100).toFixed(0) + ' cm' }]);
      out.appendChild(h('p', { class: 'dm-action', text: 'The model guesses depth from one flat image, so sizes are rough: good enough to drive a 3D character.' }));
      return V;
    }
    var BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [27, 29], [27, 31], [24, 26], [26, 28], [28, 30], [28, 32], [0, 11], [0, 12]];
    function render3d(w3, W, Hh) {
      var a = state.rot, ca = Math.cos(a), sa = Math.sin(a), S = Math.min(W, Hh) * 0.42;
      function P(p) { var x = p.x * ca - p.z * sa, z = p.x * sa + p.z * ca; return [W * 0.42 + x * S * (state.mirror ? -1 : 1), Hh * 0.5 + p.y * S, z]; }
      // floor grid
      cx.strokeStyle = 'rgba(92,198,166,.25)'; cx.lineWidth = 1;
      for (var g = -3; g <= 3; g++) {
        var A = P({ x: g * 0.25, y: 0.95, z: -0.75 }), B = P({ x: g * 0.25, y: 0.95, z: 0.75 }), C = P({ x: -0.75, y: 0.95, z: g * 0.25 }), D = P({ x: 0.75, y: 0.95, z: g * 0.25 });
        cx.beginPath(); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); cx.moveTo(C[0], C[1]); cx.lineTo(D[0], D[1]); cx.stroke();
      }
      var segs = BONES.map(function (b) { var p = P(w3[b[0]]), q = P(w3[b[1]]); return [p, q, (p[2] + q[2]) / 2]; }).sort(function (x, y) { return y[2] - x[2]; });
      segs.forEach(function (s) { var d = Math.max(0, Math.min(1, 0.5 - s[2])); cx.strokeStyle = 'rgba(92,198,166,' + (0.45 + d * 0.55).toFixed(2) + ')'; cx.lineWidth = 6 + d * 6; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(s[0][0], s[0][1]); cx.lineTo(s[1][0], s[1][1]); cx.stroke(); });
      var hd = P(w3[0]); cx.fillStyle = '#e2552d'; cx.beginPath(); cx.arc(hd[0], hd[1], S * 0.07, 0, 6.2832); cx.fill();
    }
    function spin() {
      if (!state.alive || state.mode !== 'photo' || !state.w3) { state.spin = false; return; }
      state.rot += MLX.reduced() ? 0 : 0.012;
      var W = canvas.width, Hh = canvas.height;
      cx.fillStyle = '#17211d'; cx.fillRect(0, 0, W * 0.74, Hh);
      render3d(state.w3, W, Hh);
      if (!MLX.reduced()) requestAnimationFrame(spin); else state.spin = false;
    }

    function still(own) { stop(); state.mode = 'photo'; st.setMode('photo'); state.own = own; state.w3 = null; photo(); }
    return { destroy: function () { state.alive = false; stop(); },
      file: { kind: 'photo', use: function (c) { still({ canvas: c, mine: true }); } },
      /* "What it gets wrong": the same sample photo, made harder */
      fail: function (set) {
        if (set.bg) state.bg = set.bg;
        var p = ctx.samples.photos[set.photo];
        MLX.img(MLX.asset(p.file)).then(function (img) { still({ canvas: MLX.tweak(img, set.how), credit: p.credit }); }).catch(function (e) { st.status.set(MLX.err(e), 'err'); });
      } };
  };
})();
