"""Resize the chosen photos to s-*.jpg (long side 960, JPEG q78, < 170 KB) and record credits -> _parts/photos.json

    python tools/samples/photos_final.py

Candidates come from photo_search.py (Wikimedia Commons; candidate list in _parts/cand_<slot>.json, files in
CAND_DIR) or from Pexels stock photos already used in other apps on this PC.
"""
import io
import json
import os
from pathlib import Path

from PIL import Image

from common import ASSETS, HERE, PARTS, save_part

CAND = Path(os.environ.get("CAND_DIR", str(HERE / "_cand")))
DOCS = HERE.parents[2]

# key -> ("commons", slot, index) or ("local", path)
PICKS = {
    "face": ("local", DOCS / "csuitecoach-forms" / "theme" / "assets" / "ph-ceo.jpg"),
    "hand": ("commons", "hand", 0),
    "body": ("commons", "body4", 11),
    "street": ("commons", "street4", 10),
    "kitchen": ("commons", "kitchen2", 9),
    "dog-beach": ("commons", "dogbeach", 0),
    "cutout": ("commons", "cutout", 3),
    "depth": ("commons", "depth", 10),
    "sort-1": ("commons", "sortA", 2),     # a dog
    "sort-2": ("commons", "sortE", 0),     # birthday cake with candles
    "sort-3": ("commons", "sortE", 6),     # a beach
    "sort-4": ("commons", "sortH", 2),     # mountains with hikers
    "sort-5": ("commons", "sortH", 7),     # a city at night
    "sort-6": ("commons", "sortC", 0),     # a letter on a desk
    "sort-7": ("commons", "car", 3),       # a car
    "sort-8": ("commons", "sortG", 11),    # a plate of food
}


def save_jpg(src, dst, long_side=960, q=78, max_kb=170):
    im = Image.open(src).convert("RGB")
    w, h = im.size
    s = long_side / max(w, h)
    im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
    while True:
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=q, optimize=True, progressive=True)
        if buf.tell() <= max_kb * 1024 or q <= 50:
            break
        q -= 4
    dst.write_bytes(buf.getvalue())
    return im.size, buf.tell() // 1024, q


AUTHOR_FIX = {"cutout": "Hisashi from Japan (derivative work)"}


def clean_author(a):
    a = a.replace("Unknown authorUnknown author", "Unknown author").strip()
    return a[:70]


def main():
    out = {}
    for key, pick in PICKS.items():
        dst = ASSETS / f"s-{key}.jpg"
        if pick[0] == "local":
            size, kb, q = save_jpg(pick[1], dst)
            out[key] = {"file": dst.name, "credit": "Pexels", "url": "https://www.pexels.com/license/"}
        else:
            slot, idx = pick[1], pick[2]
            with open(PARTS / f"cand_{slot}.json", encoding="utf-8") as f:
                c = json.load(f)[idx]
            src = CAND / slot / f"{idx:02d}.jpg"
            if not src.exists():     # candidates were in a temp folder: fetch the chosen file again
                from photo_search import get
                src = io.BytesIO(get(c["thumb"]))
            size, kb, q = save_jpg(src, dst)
            out[key] = {"file": dst.name, "credit": f"{AUTHOR_FIX.get(key) or clean_author(c['author'])}, {c['licence']}, via Wikimedia Commons",
                        "url": c["page"]}
        print(f"{key:10} {size} {kb} KB q{q} | {out[key]['credit']}")
    save_part("photos", out)


if __name__ == "__main__":
    main()
