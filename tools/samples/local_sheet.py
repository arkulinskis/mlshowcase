"""Contact sheet of local photos: python tools/samples/local_sheet.py <name> <file> [file...] -> sheet_<name>.png"""
import sys

from PIL import Image, ImageDraw

from common import HERE

files = sys.argv[2:]
tw, th, cols = 300, 300, 4
rows = (len(files) + cols - 1) // cols
im = Image.new("RGB", (cols * tw, rows * (th + 16)), "white")
d = ImageDraw.Draw(im)
for i, f in enumerate(files):
    t = Image.open(f).convert("RGB")
    t.thumbnail((tw - 6, th - 6))
    x, y = (i % cols) * tw, (i // cols) * (th + 16)
    im.paste(t, (x + 3, y + 3))
    d.text((x + 4, y + th + 1), f"{i} {f.replace(chr(92), '/').split('/')[-1]} {t.size}", fill="black")
out = HERE / f"sheet_{sys.argv[1]}.png"
im.save(out)
print(out)
