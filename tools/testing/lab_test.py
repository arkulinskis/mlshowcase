"""Known-answer checks for the Lab (theme/assets/ml-lab.js, run by Node) against numpy, Python's normal curve and torch.

    python tools/testing/lab_test.py        needs numpy; torch is optional (it checks the network's training)
"""
import json
import math
import os
import subprocess
from statistics import NormalDist

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
JS = r"""
const fs = require('fs'); globalThis.MLC = {lab: JSON.parse(fs.readFileSync('content/_labdata.json'))};
require(process.cwd() + '/theme/assets/ml-lab.js'); const L = MLX.lab, o = {};
o.line = {x: L.line.x, y: L.line.y, best: L.best(L.line), limit: L.limit(), runs: [0.05, 0.1, 0.24, 0.25, 0.27].map(s => { const r = L.run('descent', {step: s, moves: 200}); return [s, r.state, r.end]; })};
o.wave = {x: L.wave.x, y: L.wave.y, best: L.best(L.wave)};
o.thr = []; [1, 5, 20, 50].forEach(rare => [1, 2, 3].forEach(skill => [20, 50, 80].forEach(line => { const r = L.run('threshold', {rare, skill, line}); o.thr.push([rare, skill, line, r.tp, r.fp, r.fn, r.tn]); })));
o.fit = []; [[1, 15, .25], [4, 15, .25], [14, 15, .25], [14, 120, .25], [9, 40, .5]].forEach(q => { const r = L.run('overfit', {bends: q[0], points: q[1], noise: q[2]}); o.fit.push([q[0], r.train, r.test, r.practice, r.exam]); });
o.net = ['cross', 'ring'].map(p => { const r = L.run('network', {pattern: p, rounds: 300}); return {points: r.points, params: r.params, loss: r.hist[299], first: r.hist[0]}; });
o.next = []; ['fact', 'story', 'habit'].forEach(text => [.5, 1, 1.5].forEach(heat => [50, 90, 100].forEach(keep => { const r = L.run('chance', {text, heat, keep}); o.next.push([text, heat, keep, r.top, r.kept, r.tail]); })));
o.judge = L.ids.map(id => JSON.parse(L.get(id)).challenges.map(c => [id + '/' + c.id, c.options[JSON.parse(L.judge(id, c.id)).right], c.guess]));
o.safe = [L.pack('descent', {step: 'x<script>', moves: 1e9}), L.pack('descent', L.unpack('descent', 'step-0.28_surface-wave')), L.pack('meaning', {word: 'nonsense'})];
const src = fs.readFileSync('theme/assets/ml-labs.js', 'utf8');
o.lang = new Function('window', 'MLX', src.slice(src.indexOf('  function grams('), src.indexOf('  LAB.langid')) + '; return MLX.detectLanguage;')(globalThis, {});
o.lang = SENTENCES.map(q => { const r = o.lang(q[1]); return [q[0], r.list[0].lang, r.list[0].p, r.weak]; });
console.log(JSON.stringify(o));
"""
EXPECT = {"descent/small": "runs out", "descent/big": "fewer moves", "descent/edge": "blows up", "descent/valley": "different valleys",
          "network/none": "fails", "network/flat": "fails like", "network/zero": "never move", "overfit/free": "new points goes up", "overfit/more": "improves",
          "overfit/clean": "No,", "threshold/lazy": "99%", "threshold/rare": "Mostly wrong", "threshold/lower": "More false alarms",
          "meaning/opposites": "Very close", "meaning/map": "Hardly any", "meaning/two": "Both", "chance/cold": "Nearly always", "chance/hot": "Mostly from outside", "chance/fact": "Something else"}
LANG_SENTENCES = {
    "English": ["Where is the train station?", "I would like a table for two please", "Can I pay by card here?", "The meeting starts at nine tomorrow"],
    "French": ["Où se trouve la gare la plus proche ?", "Je voudrais une table pour deux personnes", "Est-ce que je peux payer par carte ?", "La réunion commence demain à neuf heures"],
    "Spanish": ["¿Dónde está la estación de tren?", "Quisiera una mesa para dos personas", "¿Puedo pagar con tarjeta?", "La reunión empieza mañana a las nueve"],
    "German": ["Wo ist der Bahnhof?", "Ich möchte einen Tisch für zwei Personen", "Kann ich mit Karte bezahlen?", "Die Besprechung beginnt morgen um neun Uhr"],
    "Italian": ["Ciao, a che ora apre la farmacia domani?", "Vorrei un tavolo per due persone", "Posso pagare con la carta?", "La riunione comincia domani alle nove"],
    "Portuguese": ["Onde fica a estação de trem?", "Eu queria uma mesa para duas pessoas", "Posso pagar com cartão?", "A reunião começa amanhã às nove horas"],
    "Dutch": ["Waar is het station?", "Ik wil graag een tafel voor twee personen", "Kan ik met een kaart betalen?", "De vergadering begint morgen om negen uur"],
    "Latvian": ["Labdien! Vai jums ir brīvs galdiņš diviem?", "Kur ir dzelzceļa stacija?", "Vai es varu maksāt ar karti?", "Sapulce sākas rīt deviņos no rīta"],
    "Polish": ["Gdzie jest najbliższa apteka?", "Poproszę stolik dla dwóch osób", "Czy mogę zapłacić kartą?", "Spotkanie zaczyna się jutro o dziewiątej"],
    "Swedish": ["Kan jag betala med kort här?", "Var ligger tågstationen?", "Jag skulle vilja ha ett bord för två", "Mötet börjar i morgon klockan nio"],
    "Finnish": ["Hyvää huomenta, missä on bussipysäkki?", "Voinko maksaa kortilla?", "Haluaisin pöydän kahdelle", "Kokous alkaa huomenna kello yhdeksän"],
    "Turkish": ["En yakın eczane nerede?", "Kartla ödeyebilir miyim?", "İki kişilik bir masa istiyorum", "Toplantı yarın saat dokuzda başlıyor"],
    "Lithuanian": ["Kur yra traukinių stotis?", "Ar galiu mokėti kortele?", "Ar turite laisvą staliuką dviem?", "Susirinkimas prasideda rytoj devintą valandą"],
    "": ["Hol van a legközelebbi vasútállomás?", "Kde je nejbližší nádraží, prosím?"]}  # never taught: must be flagged as weak
n = 0


def ok(what, cond):
    global n
    n += 1
    assert cond, what


def mulberry(seed):
    a = seed

    def imul(x, y):
        return (x * y) & 0xffffffff

    def f():
        nonlocal a
        a = (a + 0x6D2B79F5) & 0xffffffff
        t = imul(a ^ (a >> 15), 1 | a)
        t = ((t + imul(t ^ (t >> 7), 61 | t)) & 0xffffffff) ^ t
        return ((t ^ (t >> 14)) & 0xffffffff) / 4294967296
    return f


o = json.loads(subprocess.run(["node", "-e", "const SENTENCES = " + json.dumps([[k, t] for k, ts in LANG_SENTENCES.items() for t in ts]) + ";" + JS], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", check=True).stdout)

# 1 descent: least squares and the 2 / (largest curvature) limit
x, y = np.array(o["line"]["x"]), np.array(o["line"]["y"])
w, b = np.polyfit(x, y, 1)
ok("best line", abs(w - o["line"]["best"]["w"]) < 1e-9 and abs(b - o["line"]["best"]["b"]) < 1e-9)
H = 2 * np.array([[np.mean(x * x), np.mean(x)], [np.mean(x), 1]])
ok("limit", abs(2 / np.linalg.eigvalsh(H)[-1] - o["line"]["limit"]) < 1e-9)
for step, state, end in o["line"]["runs"]:
    ok("step %s %s" % (step, state), (state == "blew") == (step > o["line"]["limit"]))
    if step < o["line"]["limit"]:                    # gradient descent has an exact formula on a bowl
        p = np.array([w, b]) + np.linalg.matrix_power(np.eye(2) - step * H, 200) @ (np.array([-1.2, 4.2]) - [w, b])
        ok("end point", np.allclose(p, end[:2], atol=1e-9))
x, y = np.array(o["wave"]["x"]), np.array(o["wave"]["y"])
ws, bs = np.meshgrid(np.linspace(0.2, 5, 481), np.linspace(-math.pi, math.pi, 315))
L = np.mean((np.sin(ws[..., None] * x + bs[..., None]) - y) ** 2, axis=-1)
ok("wave best", abs(L.min() - o["wave"]["best"]["loss"]) < 2e-3 and o["wave"]["best"]["loss"] <= L.min())

# 2 threshold: counts against the exact areas of two bell curves
for rare, skill, line, tp, fp, fn, tn in o["thr"]:
    cut = math.log(line / (100 - line)) / 1.5 if line < 100 else 9
    P, N = rare * 10, 1000 - rare * 10
    ok("counts", tp + fn == P and fp + tn == N)
    ok("tp", abs(tp - P * (1 - NormalDist(skill / 2).cdf(cut))) <= 1)
    ok("fp", abs(fp - N * (1 - NormalDist(-skill / 2).cdf(cut))) <= 1)

# 3 overfitting: numpy's Chebyshev fit
for deg, tr, te, practice, exam in o["fit"]:
    tr, te = np.array(tr), np.array(te)
    c = np.polynomial.chebyshev.chebfit(tr[:, 0], tr[:, 1], deg)
    e = np.polynomial.chebyshev.chebval
    ok("practice %d" % deg, abs(np.mean((e(tr[:, 0], c) - tr[:, 1]) ** 2) - practice) < 1e-8)
    ex = np.mean((e(te[:, 0], c) - te[:, 1]) ** 2)
    ok("exam %d: %s %s" % (deg, ex, exam), abs(ex - exam) < 1e-5 * max(1, ex))

# 6 chance: softmax and top-p recomputed token by token
data = json.load(open(os.path.join(ROOT, "content", "_labdata.json"), encoding="utf-8"))
for text, heat, keep, top, kept, tail in o["next"]:
    p = [q for q in data["next"]["prompts"] if q["id"] == text][0]
    lg = np.array([l for _, l in p["top"]] + [l for l, c in p["tail"] for _ in range(c)])
    ok("vocabulary", len(lg) == 50257)
    q = np.exp((lg - lg.max()) / heat)
    q /= q.sum()
    k = len(q) if keep == 100 else int(np.searchsorted(np.cumsum(q), keep / 100 - 1e-12) + 1)
    ok("kept %s %s %s: %d %d" % (text, heat, keep, k, kept), abs(k - kept) <= 1)
    ok("top", abs(q[0] / q[:k].sum() - top) < 1e-4)
    ok("tail", abs(q[40:k].sum() / q[:k].sum() - tail) < 1e-4)

# the challenge answers, read off the runs, are the ones the explanations talk about
for group in o["judge"]:
    for name, answer, guess in group:
        ok(name + ": " + answer, EXPECT[name] in answer)
ok("links are cleaned: %s" % o["safe"], o["safe"] == ["moves-200", "step-0.28_surface-wave", "start"])

# 4 network: the same training in torch, from the same starting numbers
try:
    import torch
except ImportError:
    torch = None
    print("torch is not installed: skipped the network check")
if torch:
    torch.set_default_dtype(torch.float64)
    for net in o["net"]:
        r = mulberry(3)
        p0 = [1.6 * r() - 0.8 for _ in range(17)]
        p0[-1] = 0.0
        p = torch.tensor(p0, requires_grad=True)
        pts = torch.tensor(net["points"])
        opt = torch.optim.Adam([p], lr=0.05)
        for k in range(300):
            m = p[:12].reshape(4, 3)
            z = torch.tanh(pts[:, :2] @ m[:, :2].T + m[:, 2]) @ p[12:16] + p[16]
            loss = torch.nn.functional.binary_cross_entropy_with_logits(z, pts[:, 2])
            if k == 0:
                ok("first loss", abs(loss.item() - net["first"]) < 1e-9)
            opt.zero_grad(); loss.backward(); opt.step()
        ok("network weights", np.allclose(p.detach().numpy(), net["params"], atol=1e-5))
        ok("network loss", abs(loss.item() - net["loss"]) < 1e-8)
# 7 language profiles: everyday sentences written for this test, none taken from the corpus
known = [r for r in o["lang"] if r[0]]
right = sum(r[0] == r[1] for r in known)
print("languages: %d of %d right" % (right, len(known)), [r for r in known if r[0] != r[1]])
ok("languages", right >= .9 * len(known))
ok("no confident mistake", not [r for r in known if r[0] != r[1] and r[2] >= .9 and not r[3]])
ok("unknown languages flagged", all(r[3] for r in o["lang"] if not r[0]))
print("LAB: %d checks passed" % n)
