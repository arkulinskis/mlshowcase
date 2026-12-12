"""Build the catalogue the app runs on from content/*.json.

    python -I tools/build_catalog.py

Reads   content/_skeleton.json (halls, order), content/<hall files>.json (exhibits, written to content/BRIEF.md and
        checked by tools/content_check.py), content/_tours.json, content/_samples.json (pre-computed sample runs)
Writes  theme/assets/ml-catalog.js   window.MLC = {halls, exhibits, tours, samples, version}  (the browser's copy)
        server_code/catalog_index.py IDS, TITLES, TAGLINES, HALLS (the server only needs ids and titles)
Then run `python tools/assets.py` so the ?v= hash in anvil.yaml changes.
Exhibits not written yet get a placeholder so the app still runs (the checker's --all lists them).
"""
import hashlib
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = os.path.join(ROOT, "content")


def load(name, default=None):
    p = os.path.join(C, name)
    if not os.path.exists(p):
        return default
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def main():
    skel = load("_skeleton.json")
    written = {}
    for f in sorted(os.listdir(C)):
        if f.endswith(".json") and not f.startswith("_"):
            for e in (load(f) or {}).get("exhibits", []):
                written[e["id"]] = e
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
        exhibits.append(e)
    data = {"halls": skel["halls"], "exhibits": exhibits, "tours": load("_tours.json", {"tours": []})["tours"],
            "samples": load("_samples.json", {})}
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    version = hashlib.sha1(body.encode("utf-8")).hexdigest()[:10]
    js = ("/* ml-catalog.js: made by tools/build_catalog.py from content/*.json. Don't edit by hand. */\n"
          "window.MLC = " + body.replace("</", "<\\/") + ";\nwindow.MLC.version = '" + version + "';\n")
    with open(os.path.join(ROOT, "theme", "assets", "ml-catalog.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write(js)
    ids = [e["id"] for e in exhibits]
    py = ['"""Exhibit ids and titles for the server. Made by tools/build_catalog.py from content/*.json: don\'t edit."""',
          "IDS: set = set(%s)" % json.dumps(ids),
          "TITLES: dict = %s" % json.dumps({e["id"]: e["title"] for e in exhibits}, ensure_ascii=False, indent=1),
          "TAGLINES: dict = %s" % json.dumps({e["id"]: e["tagline"] for e in exhibits}, ensure_ascii=False, indent=1),
          "HALLS: list = %s" % json.dumps([[h["id"], h["title"], h["line"]] for h in skel["halls"]], ensure_ascii=False, indent=1),
          ""]
    with open(os.path.join(ROOT, "server_code", "catalog_index.py"), "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(py))
    drafts = [e["id"] for e in exhibits if e.get("draft")]
    print("ml-catalog.js: %d exhibits, %d KB, version %s%s" % (len(exhibits), len(js) // 1024, version,
          (", placeholders: %s" % ", ".join(drafts)) if drafts else ""))


if __name__ == "__main__":
    main()
