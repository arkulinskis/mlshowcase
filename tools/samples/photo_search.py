"""Search Wikimedia Commons for freely licensed candidate photos and build a contact sheet to look at.

    python tools/samples/photo_search.py <slot> "<search words>" [more searches...]

Downloads up to 12 candidates per slot (1200 px thumbs) to <scratch>/cand/<slot>/NN.jpg, writes their credit info to
_parts/cand_<slot>.json and a numbered contact sheet to tools/samples/sheet_<slot>.png.
"""
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw

from common import HERE, PARTS

UA = "MLShowcaseSamples/1.0 (sample builder)"
API = "https://commons.wikimedia.org/w/api.php"
CAND = Path(os.environ.get("CAND_DIR", str(HERE / "_cand")))
FREE = re.compile(r"^(cc0|cc[- ]by([- ]sa)?([- ]\d(\.\d)?)?.*|public domain|pd.*|no restrictions)$", re.I)


def get(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.read()
        except Exception as e:
            if i == tries - 1:
                raise
            time.sleep(2 + 3 * i)


def strip_html(s):
    s = re.sub(r"<[^>]+>", "", s or "")
    return re.sub(r"\s+", " ", s).strip()


def search(words, limit=20):
    q = {"action": "query", "generator": "search", "gsrnamespace": "6", "gsrsearch": words, "gsrlimit": str(limit),
         "prop": "imageinfo", "iiprop": "url|extmetadata|size", "iiurlwidth": "1200", "format": "json"}
    data = json.loads(get(API + "?" + urllib.parse.urlencode(q)))
    pages = sorted(data.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    out = []
    for p in pages:
        ii = (p.get("imageinfo") or [{}])[0]
        if not ii.get("thumburl") or not p["title"].lower().endswith((".jpg", ".jpeg")):
            continue
        md = ii.get("extmetadata", {})
        lic = strip_html(md.get("LicenseShortName", {}).get("value", ""))
        if not FREE.match(lic):
            continue
        if ii.get("width", 0) < 900 and ii.get("height", 0) < 900:
            continue
        author = strip_html(md.get("Artist", {}).get("value", "")) or "Unknown author"
        out.append({"title": p["title"], "thumb": ii["thumburl"], "page": ii.get("descriptionurl", ""),
                    "author": author[:80], "licence": lic})
    return out


def sheet(slot, items):
    tw, th = 300, 225
    cols = 4
    rows = (len(items) + cols - 1) // cols
    im = Image.new("RGB", (cols * tw, rows * (th + 18)), "white")
    d = ImageDraw.Draw(im)
    for i, it in enumerate(items):
        t = Image.open(it["path"]).convert("RGB")
        t.thumbnail((tw - 6, th - 6))
        x, y = (i % cols) * tw, (i // cols) * (th + 18)
        im.paste(t, (x + 3, y + 3))
        d.rectangle([x + 3, y + 3, x + 30, y + 22], fill="yellow")
        d.text((x + 6, y + 6), str(i), fill="black")
        d.text((x + 3, y + th + 2), (it["licence"] + " " + it["title"][5:40]), fill="black")
    out = HERE / f"sheet_{slot}.png"
    im.save(out)
    return out


def main():
    slot, queries = sys.argv[1], sys.argv[2:]
    d = CAND / slot
    d.mkdir(parents=True, exist_ok=True)
    seen, items = set(), []
    per_query = max(3, 12 // max(1, len(queries)))
    for q in queries:
        taken = 0
        for it in search(q):
            if it["title"] in seen or len(items) >= 12 or taken >= per_query:
                continue
            taken += 1
            seen.add(it["title"])
            try:
                raw = get(it["thumb"])
                Image.open(io.BytesIO(raw)).verify()
            except Exception as e:
                print("skip", it["title"], e)
                continue
            p = d / f"{len(items):02d}.jpg"
            p.write_bytes(raw)
            it["path"] = str(p)
            items.append(it)
            time.sleep(0.3)
    with open(PARTS / f"cand_{slot}.json", "w", encoding="utf-8", newline="\n") as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    if items:
        print(sheet(slot, items))
    for i, it in enumerate(items):
        print(i, it["licence"], "|", it["author"][:40], "|", it["title"][:70])


if __name__ == "__main__":
    main()
