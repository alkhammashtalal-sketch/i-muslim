#!/usr/bin/env python3
"""How far the occasion's ornament stands from the words of each widget, and how large it is, read off the real pictures.

  python3 web/scripts/season-gap.py <folder> [--least 6] [--width 364]

The folder has the same picture for Ramadan and for the Eid: <name>-ramadan.(png|webp) and <name>-eidFitr.(…). What differs between
the two is the two ornaments; everything else is the widget. Ink is what stands out of its own ground there; the frame's lines (in
both corners alike) are not words. Prints one line a pair, in points of the phone, and ends with 1 when an ornament is nearer than
`--least` points to ink, or shorter than 22 (a speck). Needs Pillow and numpy alone.
"""
import argparse, pathlib, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ap = argparse.ArgumentParser()
ap.add_argument('folder', type=pathlib.Path)
ap.add_argument('--least', type=float, default=6)
ap.add_argument('--width', type=float, default=364, help="the medium and the large one's width on the phone, in points (the small one's is by its own height)")
a = ap.parse_args()
BOARD = {'small': (170, 170), 'medium': (364, 170), 'large': (364, 382)}

bad = 0
for r in sorted(a.folder.rglob('*-ramadan.*')):
    e = r.with_name(r.name.replace('-ramadan.', '-eidFitr.'))
    size = next((k for k in BOARD if f'-{k}-' in r.name), None)
    if not e.exists() or not size:
        continue
    one, two = Image.open(r).convert('RGB'), Image.open(e).convert('RGB')
    if one.size != two.size:
        print(f'{r.stem:58} the two pictures are not of one size'); bad += 1; continue
    k = one.width / (BOARD[size][0] * a.width / 364)          # pixels in a point
    diff = np.abs(np.asarray(one, int) - np.asarray(two, int)).max(2) > 40
    if diff.sum() < 12:
        print(f'{r.stem:58} none'); continue
    ys, xs = np.nonzero(diff)
    # the pixels of either ornament, and one point round them (their soft edge)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    high = (y1 - y0 + 1) / k
    pad = int(round(24 * k))
    X0, X1, Y0, Y1 = max(0, x0 - pad), min(one.width, x1 + pad + 1), max(0, y0 - pad), min(one.height, y1 + pad + 1)
    # (by colour, so the pale green of «صحيح» is seen on the paper; its grain stays under this)
    ground = one.filter(ImageFilter.MedianFilter(int(round(9 * k)) | 1))
    ink = np.abs(np.asarray(one, int) - np.asarray(ground, int)).max(2) > 34
    # the frame's lines stand in the corner below as in the one above: what both have there is no word, nor is the outer 15 points (no view writes there)
    far = int(round(34 * k)); edge = 15.5 * k; soft = 2 * max(1, int(round(1.6 * k))) + 1
    twin = np.asarray(Image.fromarray((ink[::-1] * 255).astype('uint8')).filter(ImageFilter.MaxFilter(soft))) > 0
    rim = np.ones_like(ink); rim[far:-far, far:-far] = False
    inside = Image.new('L', one.size); ImageDraw.Draw(inside).rounded_rectangle((edge, edge, one.width - edge, one.height - edge), 14 * k, fill=255)
    line = np.asarray(inside) == 0
    ink &= ~((twin & rim) | line)
    # the ornament whole: where the lantern and the star lie over each other they may be of one colour
    whole = diff.copy()
    for y in range(y0, y1 + 1):
        row = np.nonzero(diff[y])[0]
        if len(row): whole[y, row[0]:row[-1] + 1] = True
    grow = int(round(1.4 * k)); mask = np.asarray(Image.fromarray((whole * 255).astype('uint8')).filter(ImageFilter.MaxFilter(2 * grow + 1))) > 0
    ink &= ~mask
    iy, ix = np.nonzero(ink[Y0:Y1, X0:X1])
    dy, dx = np.nonzero(diff[Y0:Y1, X0:X1])
    gap = 99.0
    if len(iy):
        for s in range(0, len(iy), 400):
            d = np.hypot(iy[s:s + 400, None] - dy[None], ix[s:s + 400, None] - dx[None])
            gap = min(gap, d.min() / k)
    word = 'near' if gap < a.least else 'speck' if high < 22 else ''
    bad += bool(word)
    print(f'{r.stem:58} high {high:5.1f}  gap {gap:5.1f}  {word}')
sys.exit(1 if bad else 0)
