"""Finds which panels came from a page, and where each one is on it, for phone.mjs's comparison shots.

Matches every panel of the chapter (from Panelyze's Pages to Panels, before upscaling) against the page, at a quarter
of the size, and keeps the ones that match well. Adds the result to pages.json, as "compare-<chapter>-<page>":
the panels in Panelyze's order and their boxes (x, y, w, h in the page's pixels).
Usage, with Panelyze's Python (it has numpy, scipy and Pillow):
    python find-panels.py <Pipeline folder> <series> <chapter folder>:<page number> ...
    e.g. python find-panels.py ~/Documents/Panelyze/.../Pipeline "Spy x Family" "Chapter_1_MISSION 1:22"
"""

import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.signal import fftconvolve

SCALE = 4
GOOD_MATCH = 0.85
GAP_MATCH = 0.6  # enough for a panel numbered between two good matches (cropped a little differently)


def load(path):
    image = Image.open(path).convert("L")
    small = image.resize((max(1, image.width // SCALE), max(1, image.height // SCALE)))
    return np.asarray(small, dtype=np.float32), image.size


def match(page, panel):
    """The best place for the panel on the page, and how well it matches (1 = exactly)."""
    panel = panel - panel.mean()
    ones = np.ones_like(panel)
    sums = fftconvolve(page, ones, mode="valid")
    variance = np.maximum(fftconvolve(page * page, ones, mode="valid") - sums * sums / panel.size, 1e-6)
    scores = fftconvolve(page, panel[::-1, ::-1], mode="valid") / np.sqrt(variance * (panel**2).sum())
    y, x = np.unravel_index(np.argmax(scores), scores.shape)
    return int(x) * SCALE, int(y) * SCALE, float(scores[y, x])


pipeline, series = Path(sys.argv[1]), sys.argv[2]
shots_file = Path(__file__).with_name("pages.json")
shots = json.loads(shots_file.read_text()) if shots_file.exists() else {}
for wanted in sys.argv[3:]:
    chapter, number = wanted.rsplit(":", 1)
    page_path = next((pipeline / "1-downloads" / series / chapter).glob(f"{int(number):03d}.*"))
    page, _ = load(page_path)
    found, weaker = {}, {}
    for panel_path in (pipeline / "3-panels" / series / chapter).glob("panel_*.*"):
        panel, (width, height) = load(panel_path)
        if panel.shape[0] > page.shape[0] or panel.shape[1] > page.shape[1] or panel.std() < 1:
            continue
        x, y, score = match(page, panel)
        number_of_panel = int(re.findall(r"\d+", panel_path.stem)[0])
        if score > GOOD_MATCH:
            found[number_of_panel] = [x, y, width, height]
        elif score > GAP_MATCH:
            weaker[number_of_panel] = [x, y, width, height]
    # A page's panels are numbered next to each other: keep the biggest such run (a plain, nearly blank panel from
    # elsewhere in the chapter can match a page's empty background).
    runs = []
    for n in sorted(found | weaker):  # weaker ones only join runs here, so they can bridge two good matches
        if n not in found and not (runs and n - runs[-1][-1] <= 2):
            continue
        if runs and n - runs[-1][-1] <= 2:
            runs[-1].append(n)
        else:
            runs.append([n])
    panels = max(runs, key=lambda run: sum(n in found for n in run))
    found.update(weaker)
    name = f"compare-{re.findall(r'[0-9.]+', chapter)[0]}-{int(number)}"
    shots[name] = {"chapter": chapter, "page": page_path.name, "panels": panels + panels[:1], "boxes": {str(n): found[n] for n in panels}}
    print(name, panels)
shots_file.write_text(json.dumps(shots, indent=1) + "\n")
