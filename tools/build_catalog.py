"""Build the catalogue the app runs on from content/*.json.

    python -I tools/build_catalog.py

Reads   content/_skeleton.json (halls, order), content/<hall files>.json (exhibits, written to content/BRIEF.md and
        checked by tools/content_check.py), content/_tours.json, content/_samples.json (pre-computed sample runs),
        content/_asks.json (the everyday question each exhibit answers), content/_labdata.json (real model numbers for
        the Lab, made by tools/samples/lab_data.py), content/_more.json (per exhibit: what it gets wrong, the time
        estimate, cost and hardware; departments with their process maps; prices with their date)
Writes  theme/assets/ml-catalog.js   window.MLC = {halls, exhibits, tours, samples, version}  (the browser's copy)
        server_code/catalog_index.py IDS, TITLES, TAGLINES, HALLS (the server only needs ids and titles)
Then run `python tools/assets.py` so the ?v= hash in anvil.yaml changes.
Exhibits not written yet get a placeholder so the app still runs (the checker's --all lists them).
"""
import hashlib
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = os.path.join(ROOT, "content")


def load(name, default=None):
    p = os.path.join(C, name)
    if not os.path.exists(p):
        return default
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def lab_titles():
    """{'lab-descent': 'Walking downhill', ...} read from the experiment list in theme/assets/ml-lab.js."""
    with open(os.path.join(ROOT, "theme", "assets", "ml-lab.js"), encoding="utf-8") as f:
        return {"lab-" + i: t for i, t in re.findall(r"\{ id: '(\w+)', run: .*?title: '([^']+)'", f.read())}


def lab_questions():
    """{'descent': {'small': 3, ...}}: every question id with its number of options, for checking what a browser sends."""
    with open(os.path.join(ROOT, "theme", "assets", "ml-lab.js"), encoding="utf-8") as f:
        parts = re.split(r"\{ id: '(\w+)', run: ", f.read())[1:]
    out = {}
    for name, body in zip(parts[::2], parts[1::2]):
        out[name] = {c: len(re.findall(r"'(?:[^'\\\\]|\\\\.)*'", o)) for c, o in re.findall(r"\{ id: '(\w+)', ask: .*?options: \[(.*?)\],\n", body)}
    return out


def french(exhibits, more):
    """theme/assets/ml-fr.js: the French texts (_fr.json), the word list of the interface (_fr_ui.json) and the recorded runs
    (_fr_runs.json: French instructions, inputs and the answers Claude really gave). Stops when something does not line up."""
    fr, ui, runs = load("_fr.json"), load("_fr_ui.json"), load("_fr_runs.json", {})
    by = {e["id"]: e for e in exhibits}
    bad = [i for i in by if i not in fr["exhibits"] and i not in fr["cards"]]
    for i, x in fr["exhibits"].items():
        for k in ("steps", "uses", "tips"):
            if len(x[k]) != len(by[i][k]):
                bad.append("%s: %d %s, English has %d" % (i, len(x[k]), k, len(by[i][k])))
        if len(x["install"]) != len(by[i]["install"]["steps"]):
            bad.append(i + ": install steps")
        r = runs.get(i)
        if r:
            x.update({k: r[k] for k in ("system", "samples", "docs") if k in r})
            x["fail"]["set"] = r["fail"]
        if by[i]["engine"] == "llm" and not r:
            bad.append(i + ": no French runs")
    for d in more["depts"]:
        x = fr["depts"][d["id"]]
        if [len(x[2]), len(x[4]), len(x[5])] != [len(d["demos"]), len(d["before"]), len(d["after"])]:
            bad.append("department " + d["id"])
    if bad:
        raise SystemExit("content/_fr*.json: " + "; ".join(bad))
    fr["notes"] = {"model": "multilingual-e5-small", "queries": runs.get("notes", {}).get("queries", []),
                   "items": [{"id": "f%d" % (n + 1), "tag": t, "text": x} for n, (t, x) in enumerate(fr["notes"]["items"])]}
    fr.update(ui)
    body = json.dumps(fr, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    with open(os.path.join(ROOT, "theme", "assets", "ml-fr.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write("/* ml-fr.js: French texts, made by tools/build_catalog.py from content/_fr*.json. Don't edit by hand. */\nwindow.MLFR = " + body + ";\n")
    print("French: %d exhibits, %d interface texts, %d KB" % (len(fr["exhibits"]), len(fr["ui"]), len(body) // 1024))


def main():
    skel = load("_skeleton.json")
    written = {}
    for f in sorted(os.listdir(C)):
        if f.endswith(".json") and not f.startswith("_"):
            for e in (load(f) or {}).get("exhibits", []):
                written[e["id"]] = e
    asks = load("_asks.json", {})
    missing = [s["id"] for s in skel["exhibits"] if not asks.get(s["id"])]
    if missing:
        raise SystemExit("content/_asks.json has no question for: " + ", ".join(missing))
    more = load("_more.json")
    missing = [s["id"] for s in skel["exhibits"] if any(not more[k].get(s["id"]) for k in ("fail", "est", "cost"))]
    if missing:
        raise SystemExit("content/_more.json needs fail, est and cost for: " + ", ".join(missing))
    for k, c in more["clips"].items():
        for f in (c["file"], c["poster"]):
            if not os.path.exists(os.path.join(ROOT, "theme", "assets", f)):
                raise SystemExit("content/_more.json: the clip of %s needs theme/assets/%s" % (k, f))
        c["kb"] = round(os.path.getsize(os.path.join(ROOT, "theme", "assets", c["file"])) / 1024)
    exhibits = []
    for n, s in enumerate(skel["exhibits"], 1):
        e = dict(written.get(s["id"]) or {})
        if not e:
            e = {"tagline": "Coming soon.", "chore": "", "before": "", "after": "", "story": "", "size": "", "tech": "",
                 "privacy": "", "steps": [], "uses": [], "tips": [], "learn": [], "related": [], "demo": {},
                 "install": {"where": "browser", "hardware": "", "time": "", "steps": [], "script": None},
                 "draft": True}
        for k in ("id", "hall", "engine", "variant", "runs", "level"):
            e[k] = s[k]
        e.setdefault("title", s["title"])
        e["no"] = n
        e["ask"] = asks[s["id"]]
        for k in ("fail", "est", "cost"):
            e[k] = more[k][s["id"]]
        exhibits.append(e)
    data = {"halls": skel["halls"], "exhibits": exhibits, "tours": load("_tours.json", {"tours": []})["tours"],
            "samples": load("_samples.json", {}), "lab": load("_labdata.json", {}),
            "more": {k: more[k] for k in ("nofile", "depts", "prices", "checked", "clips")}}
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    version = hashlib.sha1(body.encode("utf-8")).hexdigest()[:10]
    js = ("/* ml-catalog.js: made by tools/build_catalog.py from content/*.json. Don't edit by hand. */\n"
          "window.MLC = " + body.replace("</", "<\\/") + ";\nwindow.MLC.version = '" + version + "';\n")
    with open(os.path.join(ROOT, "theme", "assets", "ml-catalog.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write(js)
    french(exhibits, more)
    ids = [e["id"] for e in exhibits]
    py = ['"""Exhibit ids and titles for the server. Made by tools/build_catalog.py from content/*.json: don\'t edit."""',
          "IDS: set = set(%s)" % json.dumps(ids),
          "TITLES: dict = %s" % json.dumps({e["id"]: e["title"] for e in exhibits}, ensure_ascii=False, indent=1),
          "TAGLINES: dict = %s" % json.dumps({e["id"]: e["tagline"] for e in exhibits}, ensure_ascii=False, indent=1),
          "HALLS: list = %s" % json.dumps([[h["id"], h["title"], h["line"]] for h in skel["halls"]], ensure_ascii=False, indent=1),
          "LAB: dict = %s  # the Lab's experiments (theme/assets/ml-lab.js): their runs are kept as tries 'lab-<id>'" % json.dumps(lab_titles(), ensure_ascii=False),
          "LAB_QUESTIONS: dict = %s  # question ids and how many options each has" % json.dumps(lab_questions()),
          ""]
    with open(os.path.join(ROOT, "server_code", "catalog_index.py"), "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(py))
    drafts = [e["id"] for e in exhibits if e.get("draft")]
    print("ml-catalog.js: %d exhibits, %d KB, version %s%s" % (len(exhibits), len(js) // 1024, version,
          (", placeholders: %s" % ", ".join(drafts)) if drafts else ""))


if __name__ == "__main__":
    main()
