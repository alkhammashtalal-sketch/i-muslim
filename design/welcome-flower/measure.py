# B8 measurements (relay/w1/0072-review-queue/welcome-garden/flower-arch/report-1.md), on the files themselves:
#   python3 measure.py <premium painting 1320 × 2857> <flower painting> [<rosette painting>]
# disc():   the cream disc fitted as a circle (least squares over 720 rays, the first pixel off the cream by > thr), and
#           the medallion's shift against the premium one (mean |Δ| of grey over 400 × 400 round it, ±8 px, parabolic).
# low():    the lowest gold (r − b > 40, r > 90, rows 420–640) of the crescent and the sun, their own connected gold.
# stream(): water-blue pixels (b > r + 40 and g > r + 30) under the fountain (x 645–675, rows 2500–2551, between the
#           basin's foot and the river: the premium painting's stream is 15 of the 31 columns on every row there), and in
#           rows 0–80 the widest share of any one row that is gold (r − b > 40, r > 90) across x 300–1020 with the chain's
#           band (x 640–680) and the rosette (x 560–760) left out: the premium painting's frieze line is a row of gold.
import sys, numpy as np
from PIL import Image
from scipy import ndimage

def load(p):
    im = Image.open(p).convert('RGB')
    if im.size != (1320, 2857): im = im.resize((1320, 2857), Image.LANCZOS)
    return np.asarray(im).astype(float)

def fit(a, thr, seed=(660.5, 1145.4)):
    cream = np.array([217.8, 199.8, 165.1]); cx, cy = seed
    for _ in range(3):
        pts = []
        for k in range(720):
            t = np.radians(k / 2 + 0.25); dx, dy = np.cos(t), np.sin(t)
            for r10 in range(1000, 2300):
                r = r10 / 10; x = cx + r * dx; y = cy + r * dy
                if np.abs(a[int(round(y)), int(round(x))] - cream).sum() > thr: pts.append((x, y)); break
        P = np.array(pts); A = np.c_[2 * P[:, 0], 2 * P[:, 1], np.ones(len(P))]
        s = np.linalg.lstsq(A, (P ** 2).sum(1), rcond=None)[0]; cx, cy = s[0], s[1]
    return cx, cy, np.sqrt(s[2] + cx * cx + cy * cy)

def shift(a, b):
    A, B, E = a.mean(2), b.mean(2), {}
    for dy in range(-8, 9):
        for dx in range(-8, 9):
            E[(dx, dy)] = np.abs(A[945:1345, 460:860] - B[945 + dy:1345 + dy, 460 + dx:860 + dx]).mean()
    dx, dy = min(E, key=E.get)
    para = lambda m, z, p: 0 if m - 2 * z + p == 0 else 0.5 * (m - p) / (m - 2 * z + p)
    return dx + para(E[(dx - 1, dy)], E[(dx, dy)], E[(dx + 1, dy)]), dy + para(E[(dx, dy - 1)], E[(dx, dy)], E[(dx, dy + 1)])

def low(a):
    g = (a[..., 0] - a[..., 2] > 40) & (a[..., 0] > 90)
    sub = g[420:640]; lab, n = ndimage.label(sub, structure=np.ones((3, 3))); out = {}
    for name, (x0, x1) in {'crescent': (300, 460), 'sun': (860, 1010)}.items():
        ids = [i for i in set(lab[:, x0:x1][sub[:, x0:x1]].tolist()) if ndimage.sum(sub, lab, i) > 300]
        m = np.isin(lab, ids); ys = []
        for x in range(x0, x1):
            col = np.where(m[:, x])[0]; ys.append(int(col.max() + 420) if len(col) else 0)
        out[name] = (x0, ys)
    return out

def stream(a):
    water = (a[..., 2] > a[..., 0] + 40) & (a[..., 1] > a[..., 0] + 30)
    gold = (a[..., 0] - a[..., 2] > 40) & (a[..., 0] > 90)
    keep = np.zeros(1320, bool); keep[300:1021] = True; keep[560:761] = False
    top = gold[0:81][:, keep]
    return int(water[2500:2552, 645:676].sum()), round(float(top.mean(1).max()), 3)

prem = load(sys.argv[1])
for p in sys.argv[2:]:
    a = load(p); name = p.split('/')[-1]
    for thr in (120, 200):
        print(name, f'thr {thr}: premium centre (%.2f, %.2f) R %.2f' % fit(prem, thr), '| this (%.2f, %.2f) R %.2f' % fit(a, thr))
    print(name, 'medallion shift against premium (dx, dy): (%.2f, %.2f)' % shift(prem, a))
    L = low(a); print(name, 'lowest gold: crescent', max(L['crescent'][1]), 'sun', max(L['sun'][1]))
    print(name, 'water px under the fountain, widest gold row share at the top:', stream(a), '| premium:', stream(prem))
