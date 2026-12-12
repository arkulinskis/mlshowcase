"""Image model outputs with transformers: CLIP sorting, depth map, background removal -> _parts/images.json

    python tools/samples/ml_images.py      (run photos_final.py first)
"""
import warnings

import numpy as np
import torch
from PIL import Image

from common import ASSETS, save_part
from texts import SORT_LABELS

warnings.filterwarnings("ignore")
torch.set_grad_enabled(False)

CLIP = "openai/clip-vit-base-patch32"
DEPTH = "depth-anything/Depth-Anything-V2-Small-hf"
RMBG = "briaai/RMBG-1.4"


def clip():
    from transformers import CLIPModel, CLIPProcessor
    model = CLIPModel.from_pretrained(CLIP).eval()
    proc = CLIPProcessor.from_pretrained(CLIP)
    prompts = [f"a photo of {l}." for l in SORT_LABELS]
    photos = []
    for i in range(1, 9):
        f = f"s-sort-{i}.jpg"
        im = Image.open(ASSETS / f).convert("RGB")
        inp = proc(text=prompts, images=im, return_tensors="pt", padding=True)
        probs = model(**inp).logits_per_image.softmax(dim=1)[0].tolist()
        p = {l: round(float(v), 4) for l, v in zip(SORT_LABELS, probs)}
        photos.append({"file": f, "probs": p})
        best = max(p, key=p.get)
        print(f, "->", best, p[best])
    return {"model": CLIP, "labels": SORT_LABELS, "photos": photos}


def depth():
    from transformers import pipeline
    pipe = pipeline("depth-estimation", model=DEPTH, device=-1)
    im = Image.open(ASSETS / "s-depth.jpg").convert("RGB")
    r = pipe(im)
    d = r["predicted_depth"]
    d = d.squeeze().cpu().numpy() if hasattr(d, "cpu") else np.asarray(d)
    # Depth Anything predicts relative inverse depth (bigger = nearer): normalise so near = white
    d = np.array(Image.fromarray(d.astype(np.float32)).resize(im.size, Image.BICUBIC))
    d = (d - d.min()) / max(1e-6, d.max() - d.min())
    Image.fromarray((d * 255).round().astype(np.uint8), "L").save(ASSETS / "s-depth-map.png", optimize=True)
    print("depth map", im.size)
    return {"model": DEPTH, "photo": "s-depth.jpg", "map": "s-depth-map.png"}


def rmbg():
    try:
        from transformers import pipeline
        pipe = pipeline("image-segmentation", model=RMBG, trust_remote_code=True, device=-1)
        im = Image.open(ASSETS / "s-cutout.jpg").convert("RGB")
        out = pipe(im)               # RGBA image with the background made transparent
        if isinstance(out, list):
            out = out[0].get("image", out[0])
        px = np.array(out.convert("RGBA"))
        px[px[..., 3] == 0, :3] = 0      # fully transparent pixels: drop their colour so the PNG compresses well
        out = Image.fromarray(px, "RGBA")
        out.save(ASSETS / "s-cutout-out.png", optimize=True)
        a = px[..., 3]
        print("rmbg", out.size, "opaque share", round(float((a > 128).mean()), 3))
        return {"model": RMBG, "photo": "s-cutout.jpg", "cutout": "s-cutout-out.png"}
    except Exception as e:
        print("RMBG failed:", repr(e)[:400])
        return None


def main():
    save_part("images", {"clip": clip(), "depth": depth(), "rmbg": rmbg()})


if __name__ == "__main__":
    main()
