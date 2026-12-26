"""Letter profiles for "Which language is this?": weights of the 400 commonest trigrams per language.

    python tools/samples/lang_profiles.py <folder>     downloads the Tatoeba exports into <folder>, prints the accuracy
                                                       on 400 sentences per language kept apart, writes content/_labdata.json

Weight = round(10 * ln(frequency / floor)). A language's score is the sum of the weights of the text's trigrams (a naive
Bayes classifier without priors); TEMP turns score gaps into honest percentages (fitted on a third set of sentences).
Sentences: tatoeba.org, CC BY 2.0. Only the counts are kept, no sentence.
"""
import bz2
import collections
import json
import math
import pathlib
import random
import re
import sys
import urllib.request

LANGS = {"English": "eng", "French": "fra", "Spanish": "spa", "German": "deu", "Italian": "ita", "Portuguese": "por",
         "Dutch": "nld", "Latvian": "lvs", "Lithuanian": "lit", "Polish": "pol", "Swedish": "swe", "Finnish": "fin", "Turkish": "tur"}
TOP, FLOOR, TEMP = 400, .3, 30
OUT = pathlib.Path(__file__).resolve().parents[2] / "content" / "_labdata.json"


def grams(text):
    t = " " + re.sub(r"\s+", " ", re.sub("[^a-z\u00e0-\u024f]", " ", text.replace("\u0130", "i").lower())).strip() + " "
    return collections.Counter(t[i:i + 3] for i in range(len(t) - 2))


def main(folder):
    folder.mkdir(parents=True, exist_ok=True)
    random.seed(7)
    train, held = {}, {}
    for name, code in LANGS.items():
        file = folder / (code + ".bz2")
        if not file.exists():
            urllib.request.urlretrieve(f"https://downloads.tatoeba.org/exports/per_language/{code}/{code}_sentences.tsv.bz2", file)
        with bz2.open(file, "rt", encoding="utf8") as f:
            rows = sorted({line.rstrip("\n").split("\t")[2] for line in f})
        random.shuffle(rows)
        held[name], train[name] = rows[:400], rows[400:7800]
    weights = {}
    for name, rows in train.items():
        count = collections.Counter()
        for r in rows:
            count.update(grams(r))
        total = sum(count.values())
        weights[name] = {g: round(10 * math.log(max(1, round(1e4 * n / total)) / FLOOR)) for g, n in count.most_common(TOP)}
    right = 0
    for name, rows in held.items():
        for r in rows:
            q = grams(r)
            right += max(weights, key=lambda k: sum(n * weights[k].get(g, 0) for g, n in q.items())) == name
    tested = sum(map(len, held.values()))
    print(f"right on {right} of {tested} sentences kept apart ({right / tested:.1%})")
    data = json.loads(OUT.read_text(encoding="utf8"))
    data["langs"] = {"temp": TEMP, "tested": tested, "right": right, "profiles": {  # each entry: 3 letters + chr(48 + weight)
        name: "".join(g + chr(48 + w) for g, w in sorted(ws.items(), key=lambda x: -x[1])) for name, ws in weights.items()}}
    OUT.write_bytes(json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf8"))


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]))
