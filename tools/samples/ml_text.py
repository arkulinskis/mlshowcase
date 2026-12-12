"""Text model outputs with transformers (CPU): sentiment, note search, inbox sorting -> _parts/text.json

    python tools/samples/ml_text.py
"""
import warnings

import torch

from common import save_part
from texts import EMAILS, FOLDERS, NOTES, QUERIES, REVIEWS

warnings.filterwarnings("ignore")
torch.set_grad_enabled(False)

SST = "distilbert-base-uncased-finetuned-sst-2-english"
MINILM = "sentence-transformers/all-MiniLM-L6-v2"


def sentiment():
    from transformers import pipeline
    clf = pipeline("sentiment-analysis", model=SST, device=-1)
    items = []
    for text, r in zip(REVIEWS, clf(REVIEWS)):
        items.append({"text": text, "label": r["label"], "score": round(float(r["score"]), 4)})
        print(f"{r['label']:8} {r['score']:.3f} {text[:60]}")
    return {"model": SST, "items": items}


_tok = _mod = None


def embed(texts):
    """Mean pooling over tokens (attention mask) + L2 normalise, like Transformers.js feature-extraction
    {pooling: 'mean', normalize: true}."""
    global _tok, _mod
    from transformers import AutoModel, AutoTokenizer
    if _tok is None:
        _tok = AutoTokenizer.from_pretrained(MINILM)
        _mod = AutoModel.from_pretrained(MINILM).eval()
    enc = _tok(list(texts), padding=True, truncation=True, return_tensors="pt")
    out = _mod(**enc).last_hidden_state
    m = enc["attention_mask"].unsqueeze(-1).float()
    v = (out * m).sum(1) / m.sum(1).clamp(min=1e-9)
    return torch.nn.functional.normalize(v, p=2, dim=1)


def notes():
    nv = embed([t for _, _, t in NOTES])
    qv = embed(QUERIES)
    sims = qv @ nv.T
    queries = []
    for qi, q in enumerate(QUERIES):
        s, idx = torch.topk(sims[qi], 5)
        top = [{"id": NOTES[i][0], "score": round(float(v), 4)} for v, i in zip(s.tolist(), idx.tolist())]
        queries.append({"q": q, "top": top})
        print(q, "->", [(t["id"], t["score"]) for t in top[:3]], "|", NOTES[idx[0]][2][:50])
    return {"model": "all-MiniLM-L6-v2 (mean pooling, normalised)",
            "items": [{"id": i, "text": t, "tag": g} for i, g, t in NOTES], "queries": queries}


def inbox():
    fv = embed(["This email is about " + d for _, d in FOLDERS])
    ev = embed([f"{s}. {b}" for s, b in EMAILS])
    sims = ev @ fv.T
    emails = []
    for ei, (s, b) in enumerate(EMAILS):
        scores = {FOLDERS[fi][0]: round(float(sims[ei, fi]), 4) for fi in range(len(FOLDERS))}
        emails.append({"subject": s, "body": b, "scores": scores})
        best = max(scores, key=scores.get)
        print(f"{best:24} {scores[best]:.3f} {s}")
    return {"model": "all-MiniLM-L6-v2 (mean pooling, normalised; cosine with 'This email is about ' + description)",
            "folders": [{"name": n, "desc": d} for n, d in FOLDERS], "emails": emails}


def main():
    save_part("text", {"reviews": sentiment(), "notes": notes(), "inbox": inbox()})


if __name__ == "__main__":
    main()
