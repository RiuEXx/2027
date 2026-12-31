"""Square-crop the chosen photos and strip their metadata.

Usage: python tools/crop.py <jobs.json>   [{"src", "out", "crop": [cx, cy, size]}, ...]
cx, cy: the centre, as a fraction of width and height. size: a fraction of the short side.
The originals are only read, never changed.
"""
import json
import sys

from PIL import Image, ImageOps

EDGE = 900

for job in json.load(open(sys.argv[1], encoding="utf-8")):
    with Image.open(job["src"]) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        cx, cy, size = job["crop"]
        side = round(min(im.size) * min(size, 1))
        x = min(max(round(im.width * cx - side / 2), 0), im.width - side)
        y = min(max(round(im.height * cy - side / 2), 0), im.height - side)
        im = im.crop((x, y, x + side, y + side))
        im.thumbnail((EDGE, EDGE), Image.LANCZOS)
        # A fresh save without exif= drops all metadata (GPS included).
        im.save(job["out"], "JPEG", quality=82, optimize=True, progressive=True)
