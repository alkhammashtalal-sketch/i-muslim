# The clear sky at the top of the flower arch, element by element (welcome-island.md item 2, redone 27 December 2026).
# The first patch was a rectangle of sky laid over the painting: on the notch iPhones and on Android it cut the gold
# filigree in two straight lines and left half flowers under it. Here nothing is ever cut: each sprig, star and flower
# near a cutout is whole or wholly gone, and what stands behind it is the painting's own lapis carried on under it
# (its tone from the pixels round the element, its grain from the clear sky between the two sprigs).
#   python3 make-clear.py <web/public/art dir>       (Pillow, numpy, OpenCV)
#
# Writes welcome-flower-sky.webp, lossless: one sheet of eight pieces, each with its element's own outline as its alpha
# (soft over the element's shadow), and prints where each lies in the painting and on the sheet, the table of
# web/src/v2/welcome/flower.ts (CLEAR). The page lays a pair of pieces only where a cutout comes to it (clearOf).
import json, sys
import numpy as np, cv2
from PIL import Image

OUT = sys.argv[1].rstrip('/') + '/'
mir = lambda p: [(1319.5 - x, y) for x, y in p]
FLOWER1 = [(600, 126), (643, 126), (643.5, 180), (642.6, 186), (639.6, 192), (636.6, 197), (633.6, 201.5), (631, 198), (633.5, 190), (634, 176), (600, 176)]
FLOWER2 = [(568, 172), (622, 172), (622, 214), (607, 222), (607, 234), (604.6, 239), (600.8, 244), (596.2, 248.5), (591, 252.4), (588, 253), (592, 246), (596, 238), (568, 222)]
ELEMENTS = {
  'sprigs': [
    [(357, 80), (384, 78), (384, 40), (612, 40), (612, 140), (562, 142), (540, 124), (515, 120), (460, 120), (428, 122), (428, 190), (380, 190), (380, 128), (388, 118), (372, 104), (357, 92)],
    [(962, 80), (938, 78), (938, 40), (708, 40), (708, 142), (758, 142), (778, 126), (800, 120), (859, 120), (892, 122), (892, 180), (920, 182), (928, 208), (949, 208), (946, 195), (940, 172), (942, 158), (942, 146), (938, 122), (946, 104), (962, 92)]],
  'stars': [[(460, 121), (516, 121), (516, 183), (460, 183)], [(806, 121), (860, 121), (860, 184), (806, 184)]],
  'flowers1': [FLOWER1, mir(FLOWER1)],
  'flowers2': [FLOWER2, mir(FLOWER2)],
}
im = np.array(Image.open(OUT + 'welcome-flower.webp').convert('RGB'))
H = 300
top = im[:H].astype(np.int16)
r, g, b = top[..., 0], top[..., 1], top[..., 2]
drawn = ((b < r + 25) | (r + g + b > 300) | (r + g > 165)).astype(np.uint8)
halo = cv2.dilate(drawn, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))   # the painting's own dark edge round each element
f = top.astype(np.float32)
# the tone: the free lapis round a hole, past the shadow the painting gives each element, carried in from its edge
free = 1 - cv2.dilate(drawn, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (23, 23)))
def carry(s):
    w = cv2.GaussianBlur(free.astype(np.float32), (0, 0), s)
    return cv2.GaussianBlur(f * free[..., None], (0, 0), s) / np.maximum(w, 1e-6)[..., None], w
tone = None
for s in (30, 16, 9):
    t, w = carry(s)
    k = np.clip(w / .12, 0, 1)[..., None]
    tone = t if tone is None else tone * (1 - k) + t * k
# the grain: the clear sky between the sprigs, its tone taken out, laid with its mirror images
gx0, gy0, gx1, gy1 = 618, 42, 702, 124
assert halo[gy0:gy1, gx0:gx1].sum() == 0
src = f[gy0:gy1, gx0:gx1]
grain = src - cv2.GaussianBlur(f, (0, 0), 9)[gy0:gy1, gx0:gx1]
grain -= cv2.GaussianBlur(grain.mean(1, keepdims=True), (1, 1), 0).reshape(-1, 1, 3) + grain.mean(0, keepdims=True) - grain.mean((0, 1))
tile = np.vstack([np.hstack([grain, grain[:, ::-1]]), np.hstack([grain[::-1], grain[::-1, ::-1]])])
reps = (H // tile.shape[0] + 1, 1320 // tile.shape[1] + 1, 1)
fill = np.clip(tone + np.tile(tile, reps)[:H, :1320], 0, 255)
ring = np.clip(cv2.GaussianBlur(halo.astype(np.float32), (0, 0), 1.6) * 2 - 1, 0, 1)
core = cv2.dilate(drawn, np.ones((5, 5), np.uint8))
pieces = []
for name, polys in ELEMENTS.items():
    for p in polys:
        m = np.zeros((H, 1320), np.uint8)
        cv2.fillPoly(m, [np.round(np.array(p) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
        a = halo * cv2.GaussianBlur(m, (0, 0), .7).astype(np.float32) / 255 * np.where(core > 0, 1.0, ring)
        a = (a * 255).round().astype(np.uint8)
        ys, xs = np.nonzero(a > 2)
        x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
        pieces.append((name, x0, y0, np.dstack([fill, a]).round().astype(np.uint8)[y0:y1, x0:x1]))
# the sheet: the two sprigs side by side, the six small pieces in a row under them, 4 px between
rows = [pieces[:2], pieces[2:]]
W = max(sum(q[3].shape[1] + 4 for q in row) for row in rows)
sheet = np.zeros((sum(max(q[3].shape[0] for q in row) + 4 for row in rows), W, 4), np.uint8)
table, y = [], 0
for row in rows:
    x = 0
    for name, px, py, art in row:
        h, w = art.shape[:2]
        sheet[y:y + h, x:x + w] = art
        table.append(dict(of=name, x=px, y=py, w=w, h=h, sx=x, sy=y))
        x += w + 4
    y += max(q[3].shape[0] for q in row) + 4
Image.fromarray(sheet, 'RGBA').save(OUT + 'welcome-flower-sky.webp', lossless=True, quality=100, method=6)
back = np.array(Image.open(OUT + 'welcome-flower-sky.webp'))
assert (back[..., 3] == sheet[..., 3]).all() and (back[sheet[..., 3] > 0] == sheet[sheet[..., 3] > 0]).all()
print(json.dumps(dict(w=W, h=sheet.shape[0], pieces=table)))
