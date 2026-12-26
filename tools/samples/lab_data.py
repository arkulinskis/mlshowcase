"""Real model numbers for the Lab -> content/_labdata.json (run once on a PC with torch + transformers; CPU is fine).

    python tools/samples/lab_data.py

words   all-MiniLM-L6-v2 vectors of 48 words: every pair's cosine, and the PCA map in 3 dimensions
next    GPT-2's scores for the next token after a prompt: the top 40 exactly, the other 50,217 as a fine histogram of
        scores, so softmax at any temperature can be recomputed in the browser. The error is measured here.
"""
import json
import os
import sys

import numpy as np
import torch

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
torch.set_grad_enabled(False)

GROUPS = [
    ("Animals", ["dog", "cat", "horse", "wolf", "salmon", "eagle", "mouse", "whale"]),
    ("Food", ["bread", "cheese", "apple", "soup", "coffee", "chocolate", "carrot", "rice"]),
    ("Weather", ["hot", "cold", "rain", "snow", "storm", "sunny", "wind", "ice"]),
    ("Money", ["bank", "loan", "salary", "price", "tax", "invoice", "cheap", "expensive"]),
    ("Music", ["guitar", "piano", "song", "drum", "violin", "melody", "loud", "quiet"]),
    ("Travel", ["train", "airport", "ticket", "river", "bridge", "hotel", "map", "beach"]),
]
PROMPTS = [("fact", "The capital of France is"), ("story", "Once upon a time there was a"), ("habit", "I drink a cup of")]
TOP = 40


def words():
    from transformers import AutoModel, AutoTokenizer
    name = "sentence-transformers/all-MiniLM-L6-v2"
    tok, mod = AutoTokenizer.from_pretrained(name), AutoModel.from_pretrained(name).eval()
    ws = [w for _, g in GROUPS for w in g]
    enc = tok(ws, padding=True, return_tensors="pt")
    out = mod(**enc).last_hidden_state
    m = enc["attention_mask"].unsqueeze(-1).float()
    v = torch.nn.functional.normalize((out * m).sum(1) / m.sum(1), dim=1).double().numpy()
    cos = v @ v.T
    c = v - v.mean(0)
    u, s, _ = np.linalg.svd(c, full_matrices=False)
    var = s ** 2 / (s ** 2).sum()
    pos = (u * s)[:, :3]
    n = len(ws)
    return {"model": "all-MiniLM-L6-v2 (mean pooling, normalised), 384 numbers per word",
            "groups": [g for g, _ in GROUPS], "words": ws, "group": [i for i, (_, g) in enumerate(GROUPS) for _ in g],
            "pos": [[round(float(x), 4) for x in p] for p in pos], "var": [round(float(x), 4) for x in var[:3]],
            "cos": [[round(float(cos[i, j]), 3) for j in range(i)] for i in range(n)]}


def softmax_parts(top, tail, t):
    m = top[0]
    a = np.exp((top - m) / t)
    b = sum(c * np.exp((l - m) / t) for l, c in tail)
    return a / (a.sum() + b), b / (a.sum() + b)


def nexttok():
    from transformers import AutoModelForCausalLM, AutoTokenizer
    tok, mod = AutoTokenizer.from_pretrained("gpt2"), AutoModelForCausalLM.from_pretrained("gpt2").eval()
    out = []
    for pid, text in PROMPTS:
        lg = mod(**tok(text, return_tensors="pt")).logits[0, -1].double().numpy()
        order = np.argsort(-lg)
        top, rest = lg[order[:TOP]], lg[order[TOP:]]
        width = 0.1                                     # bins of 0.1 score, each kept as (mean score, how many)
        k = np.floor(rest / width).astype(int)
        tail = [(float(rest[k == b].mean()), int((k == b).sum())) for b in sorted(set(k), reverse=True)]
        r_top, r_tail = np.round(top, 3), [(round(l, 3), c) for l, c in tail]
        worst = 0.0
        for t in (0.1, 0.5, 1.0, 1.5, 2.0):
            e = np.exp((lg - lg.max()) / t)
            true = e / e.sum()
            p, tl = softmax_parts(r_top, r_tail, t)
            worst = max(worst, abs(p - true[order[:TOP]]).max(), abs(tl - true[order[TOP:]].sum()))
        print(pid, "worst error in any chance: %.5f" % worst, [(tok.decode([int(i)]), round(float(l), 2)) for i, l in zip(order[:8], top)])
        assert worst < 0.001
        out.append({"id": pid, "text": text, "vocab": len(lg), "top": [[tok.decode([int(i)]), float(l)] for i, l in zip(order[:TOP], r_top)], "tail": r_tail})
    return {"model": "GPT-2 (124M parameters, OpenAI, 2019)", "prompts": out}


if __name__ == "__main__":
    d = {"words": words(), "next": nexttok()}
    w = d["words"]
    n = len(w["words"])
    C = np.eye(n)
    for i in range(n):
        for j in range(i):
            C[i, j] = C[j, i] = w["cos"][i][j]
    P = np.array(w["pos"])
    print("variance kept in 3D:", sum(w["var"]))
    for q in ("bank", "hot", "river", "mouse", "cheap", "loud", "coffee"):
        i = w["words"].index(q)
        near = [w["words"][j] + " %.2f" % C[i, j] for j in np.argsort(-C[i]) if j != i][:5]
        mapn = [w["words"][j] for j in np.argsort(((P - P[i]) ** 2).sum(1)) if j != i][:5]
        print(q, near, "| map:", mapn)
    with open(os.path.join(ROOT, "content", "_labdata.json"), encoding="utf-8") as f:
        d["langs"] = json.load(f)["langs"]   # written by lang_profiles.py: keep it
    with open(os.path.join(ROOT, "content", "_labdata.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    print(os.path.getsize(os.path.join(ROOT, "content", "_labdata.json")), "bytes")
