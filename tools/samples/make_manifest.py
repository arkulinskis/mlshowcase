"""Join the parts into content/_samples.json (UTF-8, indent 1) and check sizes + dashes.

    python tools/samples/make_manifest.py

Order to remake everything: photo_search.py (per slot) -> photos_final.py -> tts_kokoro.py -> chatterbox_samples.py
-> asr.py -> sounds.py -> ml_text.py -> ml_images.py -> make_manifest.py
"""
import json

from common import APP, ASSETS, load_part

ORDER = ["face", "hand", "body", "street", "kitchen", "dog-beach", "cutout", "depth"] + [f"sort-{i}" for i in range(1, 9)]


def main():
    photos = load_part("photos")
    kok = load_part("kokoro")
    asr = load_part("asr")
    cb = load_part("chatterbox")
    snd = load_part("sounds")
    text = load_part("text")
    img = load_part("images")

    read = dict(kok["read"])
    read.update({"transcript": asr["read"]["transcript"], "words": asr["read"]["words"], "asr": asr["asr"]})
    memo = {"file": kok["memo"]["file"], "script": kok["memo"]["script"], "transcript": asr["memo"]["transcript"],
            "words": asr["memo"]["words"], "asr": asr["asr"], "seconds": kok["memo"]["seconds"]}
    emotion = vc = None
    if cb:
        emotion = [{k: e[k] for k in ("label", "setting", "file", "text", "seconds")} for e in cb["emotion"]]
        vc = {k: cb["vc"][k] for k in ("source", "result", "target", "model")}
        vc["text"] = kok["vc_source"]["text"]
    out = {
        "photos": {k: photos[k] for k in ORDER},
        "read": read,
        "voices": kok["voices"],
        "emotion": emotion,
        "vc": vc,
        "memo": memo,
        "sounds": [{"label": "Whistling", "file": "s-snd-whistle.mp3", "seconds": snd["whistle"]},
                   {"label": "Knocking", "file": "s-snd-knock.mp3", "seconds": snd["knock"]},
                   {"label": "Music", "file": "s-snd-music.mp3", "seconds": snd["music"]},
                   {"label": "Speech", "file": "s-memo.mp3", "seconds": kok["memo"]["seconds"]}],
        "reviews": text["reviews"],
        "notes": text["notes"],
        "inbox": text["inbox"],
        "clip": img["clip"],
        "depth": img["depth"],
        "rmbg": img["rmbg"],
    }
    s = json.dumps(out, ensure_ascii=False, indent=1)
    assert "—" not in s and "–" not in s, "em/en dash found"
    with open(APP / "content" / "_samples.json", "w", encoding="utf-8", newline="\n") as f:
        f.write(s + "\n")
    # every referenced asset exists
    refs = set()

    def walk(v):
        if isinstance(v, dict):
            for x in v.values():
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)
        elif isinstance(v, str) and v.startswith("s-") and "." in v:
            refs.add(v)
    walk(out)
    missing = [r for r in sorted(refs) if not (ASSETS / r).exists()]
    total = sum(p.stat().st_size for p in ASSETS.glob("s-*"))
    print(f"{len(refs)} assets referenced, missing: {missing}; s-* total {total / 1048576:.2f} MB")


if __name__ == "__main__":
    main()
