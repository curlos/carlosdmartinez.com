"""Finds the lettered rows inside speech bubbles, for edit-video.mjs's highlighter: for each text box (the app's
magi-data.json box, in the upscaled panel's px), the rows of dark lettering in it, each as [x1, y1, x2, y2].
Usage: python find-text-rows.py <panel image> <x1,y1,x2,y2> [...]  (prints one JSON list of rows per box)"""
import json
import sys

from PIL import Image

image = Image.open(sys.argv[1]).convert('L')
out = []
for arg in sys.argv[2:]:
    x1, y1, x2, y2 = map(int, arg.split(','))
    box = image.crop((x1, y1, x2, y2))
    w, h = box.size
    px = box.load()
    dark = [[px[x, y] < 110 for x in range(w)] for y in range(h)]
    rows, start = [], None
    for y in range(h + 1):
        ink = y < h and sum(dark[y]) > w * 0.01
        if ink and start is None:
            start = y
        if not ink and start is not None:
            if rows and start - rows[-1][1] < h * 0.015:  # a small gap: the same row (accents, punctuation)
                rows[-1][1] = y
            else:
                rows.append([start, y])
            start = None
    found = []
    for a, b in rows:
        if b - a < h * 0.04:  # specks, not letters
            continue
        cols = [x for x in range(w) if any(dark[y][x] for y in range(a, b))]
        found.append([x1 + cols[0], y1 + a, x1 + cols[-1], y1 + b])
    out.append(found)
print(json.dumps(out))
