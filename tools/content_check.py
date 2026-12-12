"""Check exhibit content files against content/BRIEF.md.

    python -I tools/content_check.py content/sight_hearing_voice.json [more files]   -> OK or a list of problems
    python -I tools/content_check.py --all                                           -> every content/*.json + coverage
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKEL = json.load(open(os.path.join(ROOT, "content", "_skeleton.json"), encoding="utf-8"))
SK = {e["id"]: e for e in SKEL["exhibits"]}
BANNED = ["streamline", "empower", "unlock", "seamless", "cutting-edge", "cutting edge", "revolutionis", "revolutioniz",
          "game-changer", "game changer", "supercharge", "elevate", "world-class", "next-generation"]
DASHES = ["—", "–"]
KINDS = {"docs", "repo", "paper", "model", "course", "article"}
WHERE = {"browser", "python", "app", "node"}


def words(s):
    return len(re.findall(r"\S+", s or ""))


def walk_strings(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, dict):
        for v in x.values():
            yield from walk_strings(v)
    elif isinstance(x, list):
        for v in x:
            yield from walk_strings(v)


def check_schema(s, path, errs):
    if not isinstance(s, dict):
        errs.append("%s: schema must be an object" % path)
        return
    t = s.get("type")
    if t == "object":
        props = s.get("properties")
        if not isinstance(props, dict) or not props:
            errs.append("%s: object needs properties" % path)
            return
        if s.get("additionalProperties") is not False:
            errs.append("%s: needs additionalProperties: false" % path)
        if sorted(s.get("required") or []) != sorted(props):
            errs.append("%s: required must list every property" % path)
        for k, v in props.items():
            check_schema(v, path + "." + k, errs)
    elif t == "array":
        check_schema(s.get("items"), path + "[]", errs)
    elif t in ("string", "number", "integer", "boolean"):
        pass
    elif "enum" in s:
        pass
    else:
        errs.append("%s: unsupported type %r" % (path, t))


def matches(v, s, path, errs):
    t = s.get("type")
    if "enum" in s and v not in s["enum"]:
        errs.append("%s: %r not in enum" % (path, v))
        return
    if t == "object":
        if not isinstance(v, dict):
            errs.append("%s: expected object" % path)
            return
        props = s.get("properties", {})
        extra = set(v) - set(props)
        missing = set(s.get("required", [])) - set(v)
        if extra:
            errs.append("%s: extra keys %s" % (path, sorted(extra)))
        if missing:
            errs.append("%s: missing keys %s" % (path, sorted(missing)))
        for k in props:
            if k in v:
                matches(v[k], props[k], path + "." + k, errs)
    elif t == "array":
        if not isinstance(v, list):
            errs.append("%s: expected array" % path)
            return
        for i, x in enumerate(v):
            matches(x, s.get("items", {}), "%s[%d]" % (path, i), errs)
    elif t == "string" and not isinstance(v, str):
        errs.append("%s: expected string" % path)
    elif t == "integer" and not (isinstance(v, int) and not isinstance(v, bool)):
        errs.append("%s: expected integer" % path)
    elif t == "number" and not (isinstance(v, (int, float)) and not isinstance(v, bool)):
        errs.append("%s: expected number" % path)
    elif t == "boolean" and not isinstance(v, bool):
        errs.append("%s: expected boolean" % path)


def check_exhibit(e, errs):
    i = e.get("id", "?")
    p = lambda m: errs.append("%s: %s" % (i, m))  # noqa: E731
    if i not in SK:
        p("unknown id")
        return
    for k in ("hall", "engine", "variant", "runs", "level"):
        if e.get(k) != SK[i][k]:
            p("%s must be %r" % (k, SK[i][k]))
    need = ["title", "tagline", "chore", "before", "after", "story", "size", "tech", "privacy", "steps", "uses", "tips",
            "install", "learn", "related", "demo"]
    for k in need:
        if k not in e:
            p("missing " + k)
    if errs and any(m.startswith(i + ": missing") for m in errs):
        return
    lim = {"title": 44, "tagline": 90, "chore": 60, "before": 16, "after": 16, "tech": 90, "size": 70}
    for k, n in lim.items():
        if not isinstance(e[k], str) or not e[k].strip():
            p("%s must be a non-empty string" % k)
        elif len(e[k]) > n:
            p("%s longer than %d chars (%d)" % (k, n, len(e[k])))
    if not e["tagline"].endswith("."):
        p("tagline should end with a full stop")
    if words(e["story"]) > 70:
        p("story over 70 words")
    if not (3 <= len(e["steps"]) <= 6):
        p("steps: 3 to 6")
    for s in e["steps"]:
        if set(s) != {"t", "d"}:
            p("step needs exactly t, d")
        elif len(s["t"]) > 40 or words(s["d"]) > 40:
            p("step too long: " + s["t"])
    if not (3 <= len(e["uses"]) <= 5) or any(len(u) > 90 for u in e["uses"]):
        p("uses: 3 to 5, max 90 chars")
    if not (2 <= len(e["tips"]) <= 4) or any(len(u) > 140 for u in e["tips"]):
        p("tips: 2 to 4, max 140 chars")
    ins = e["install"]
    for k in ("where", "hardware", "time", "steps", "script"):
        if k not in ins:
            p("install." + k + " missing")
    if ins.get("where") not in WHERE:
        p("install.where must be one of %s" % sorted(WHERE))
    st = ins.get("steps") or []
    if not (2 <= len(st) <= 6):
        p("install.steps: 2 to 6")
    for s in st:
        if "t" not in s or set(s) - {"t", "code"} or len(s["t"]) > 80:
            p("install step: {t (max 80), code?}")
    sc = ins.get("script") or {}
    if set(sc) != {"file", "lang", "code"} or sc.get("lang") not in ("python", "html", "javascript"):
        p("install.script needs file, lang (python/html/javascript), code")
    elif not (15 <= sc["code"].count("\n") + 1 <= 90):
        p("install.script: 20 to 70 lines (got %d)" % (sc["code"].count("\n") + 1))
    if not (2 <= len(e["learn"]) <= 4):
        p("learn: 2 to 4")
    for l in e["learn"]:
        if set(l) != {"title", "url", "kind"} or l["kind"] not in KINDS or not l["url"].startswith("https://"):
            p("learn item: {title, url https://, kind in %s}" % sorted(KINDS))
    if "aiexpert" in e:
        a = e["aiexpert"]
        if set(a) != {"title", "url"} or not a["url"].startswith("https://aiexpert.yourupskill.com/#module/"):
            p("aiexpert: {title, url https://aiexpert.yourupskill.com/#module/<id>}")
    if not (2 <= len(e["related"]) <= 4) or any(r not in SK or r == i for r in e["related"]):
        p("related: 2 to 4 other skeleton ids")
    d = e["demo"]
    if e["engine"] == "llm":
        for k in ("input_label", "system", "schema", "samples"):
            if k not in d:
                p("demo." + k + " missing")
                return
        se = []
        check_schema(d["schema"], "schema", se)
        if d["schema"].get("type") != "object":
            se.append("schema: top level must be an object")
        for m in se:
            p(m)
        if len(d["samples"]) != 3:
            p("demo.samples: exactly 3")
        for n, s in enumerate(d["samples"]):
            if set(s) != {"label", "input", "output"}:
                p("sample %d: label, input, output" % n)
                continue
            if len(s["label"]) > 30:
                p("sample %d label over 30 chars" % n)
            if e["variant"] != "alttext" and not (25 <= words(s["input"]) <= 260):
                p("sample %d input: 40 to 220 words (got %d)" % (n, words(s["input"])))
            if not se:
                me = []
                matches(s["output"], d["schema"], "sample %d output" % n, me)
                for m in me:
                    p(m)
        if e["variant"] == "rag":
            docs = d.get("docs") or []
            if len(docs) != 8 or any(set(x) != {"id", "title", "text"} for x in docs):
                p("rag demo.docs: 8 x {id, title, text}")
    elif d not in ({}, None):
        pass  # other engines' demo data is filled in by the app builder
    for s in walk_strings(e):
        for ch in DASHES:
            if ch in s:
                p("contains a dash character: ..." + s[max(0, s.find(ch) - 30): s.find(ch) + 10] + "...")
                break
        low = s.lower()
        for b in BANNED:
            if re.search(r"\b" + re.escape(b), low) and e["install"]["script"]["code"] != s:
                p("banned word %r" % b)


def main(argv):
    files = argv
    if argv == ["--all"]:
        files = [os.path.join(ROOT, "content", f) for f in sorted(os.listdir(os.path.join(ROOT, "content")))
                 if f.endswith(".json") and not f.startswith("_")]
    errs = []
    seen = []
    for f in files:
        try:
            data = json.load(open(f, encoding="utf-8"))
        except Exception as ex:  # noqa: BLE001 - report any parse problem
            errs.append("%s: not valid JSON: %s" % (f, ex))
            continue
        for e in data.get("exhibits", []):
            check_exhibit(e, errs)
            seen.append(e.get("id"))
    dup = sorted({x for x in seen if seen.count(x) > 1})
    if dup:
        errs.append("duplicate ids: %s" % dup)
    if argv == ["--all"]:
        missing = [i for i in SK if i not in seen]
        if missing:
            errs.append("not written yet: %s" % missing)
    for m in errs:
        print("-", m)
    print("OK" if not errs else "%d problem(s)" % len(errs))
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
