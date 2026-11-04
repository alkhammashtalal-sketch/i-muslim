# «سماء» improvement 1, step 1: the retes' geometry from the Smithsonian's full-size TIFFs, before recut.py.
# The order: fit-rete.py → recut.py <tiffs> → grade.py <r3-src> → clean.py → calibrate-rete.py → make-layers.py;
# build-sky-data.mjs for the stars. Python 3 with numpy and pillow (WebP).
#   python3 fit-rete.py <dir with NMAH-78-1427-full.tif and NMAH-77-12008-full.tif> <workdir>
# Writes in <workdir>: <name>-crop.png, <name>-mask.png, fits.json (the rim's inner and outer edges, the ecliptic ring's
# inner and outer edges, as circles), <name>-tips.json (the pointers' tips: the sharpest ends of the brass).
import sys, os, json, numpy as np
from PIL import Image
src, wd = sys.argv[1:3]; os.chdir(wd)
CROPS = {'khalil': ('NMAH-78-1427-full.tif', (100, 640, 960, 1500), 0.22), 'maghribi': ('NMAH-77-12008-full.tif', (290, 1960, 1180, 2840), 0.16)}
def fitc(x, y):
    A = np.c_[2 * x, 2 * y, np.ones_like(x)]; c = np.linalg.lstsq(A, x * x + y * y, rcond=None)[0]; return c[0], c[1], np.sqrt(c[2] + c[0] ** 2 + c[1] ** 2)
def robust(P):
    cx, cy, r = fitc(P[:, 0], P[:, 1])
    for _ in range(8):
        res = np.abs(np.hypot(P[:, 0] - cx, P[:, 1] - cy) - r); k = res < max(1.0, np.percentile(res, 60)); cx, cy, r = fitc(P[k, 0], P[k, 1])
    return [float(cx), float(cy), float(r), float(np.median(np.abs(np.hypot(P[:, 0] - cx, P[:, 1] - cy) - r)))]
def conv(m, r):
    h, w = m.shape; yy, xx = np.mgrid[-r:r + 1, -r:r + 1]; k = ((xx * xx + yy * yy) <= r * r).astype(float); H, W = h + 2 * r + 1, w + 2 * r + 1
    return np.fft.irfft2(np.fft.rfft2(m, (H, W)) * np.fft.rfft2(k, (H, W)), (H, W))[r:r + h, r:r + w] / k.sum()
F = {}
for name, (f, box, tipth) in CROPS.items():
    im = Image.open(os.path.join(src, f)).convert('RGB').crop(box); im.save(f'{name}-crop.png')
    a = np.asarray(im).astype(float); h, w, _ = a.shape
    brass = (a[..., 0] + a[..., 1]) / 2 - a[..., 2]
    p50, p99 = np.percentile(brass, [50, 99]); m = brass > p50 + (p99 - p50) * 0.35
    Image.fromarray((m * 255).astype(np.uint8)).save(f'{name}-mask.png')
    t = np.linspace(0, 2 * np.pi, 1440, endpoint=False)
    # the rim: outer edge along rays from the mask's centroid, then its inner edge
    ys, xs = np.nonzero(m); c0 = (xs.mean(), ys.mean()); pts = []
    for tt in t[::2]:
        rr = np.arange(50, min(h, w) * 0.62); X = (c0[0] + rr * np.cos(tt)).astype(int); Y = (c0[1] + rr * np.sin(tt)).astype(int)
        ok = (X >= 0) & (X < w) & (Y >= 0) & (Y < h); on = m[Y[ok], X[ok]]
        if on.any(): k = np.nonzero(on)[0].max(); pts.append((X[ok][k], Y[ok][k]))
    cx, cy, R, _ = robust(np.array(pts, float))
    I2, O2 = [], []
    for tt in t:
        rr = np.arange(R - 80, R + 8, 0.25); X = np.round(cx + rr * np.cos(tt)).astype(int); Y = np.round(cy + rr * np.sin(tt)).astype(int)
        ok = (X >= 0) & (Y >= 0) & (X < w) & (Y < h); on = np.zeros(len(rr), bool); on[ok] = m[Y[ok], X[ok]]
        if not on.any(): continue
        b = np.nonzero(on)[0].max(); a0 = b
        while a0 > 0 and on[a0 - 1]: a0 -= 1
        if rr[b] - rr[a0] < 10: continue
        I2.append((cx + rr[a0] * np.cos(tt), cy + rr[a0] * np.sin(tt))); O2.append((cx + rr[b] * np.cos(tt), cy + rr[b] * np.sin(tt)))
    ri, ro = robust(np.array(I2)), robust(np.array(O2)); cx, cy = (ri[0] + ro[0]) / 2, (ri[1] + ro[1]) / 2
    # the ecliptic ring: the full circle of brass off the centre (a coarse search, then its two edges)
    ct, st = np.cos(t[::3]), np.sin(t[::3]); best = None
    for dx in range(-160, 161, 4):
        for dy in range(-160, 161, 4):
            if dx * dx + dy * dy > 160 ** 2: continue
            for r in range(int(0.5 * R), int(0.85 * R), 3):
                X = (cx + dx + r * ct).astype(int); Y = (cy + dy + r * st).astype(int); ok = (X >= 0) & (X < w) & (Y >= 0) & (Y < h)
                if ok.mean() < 0.99: continue
                s = m[Y[ok], X[ok]].mean()
                if best is None or s > best[0]: best = (s, dx, dy, r)
    _, dx, dy, r = best; ex, ey = cx + dx, cy + dy; I, O = [], []
    for tt in t:
        rr = np.arange(r - 70, r + 70, 0.25); X = np.round(ex + rr * np.cos(tt)).astype(int); Y = np.round(ey + rr * np.sin(tt)).astype(int)
        on = m[Y, X]; k = np.argmin(np.abs(rr - r))
        if not on[k]: continue
        a0 = k
        while a0 > 0 and on[a0 - 1]: a0 -= 1
        b = k
        while b < len(on) - 1 and on[b + 1]: b += 1
        I.append((ex + rr[a0] * np.cos(tt), ey + rr[a0] * np.sin(tt))); O.append((ex + rr[b] * np.cos(tt), ey + rr[b] * np.sin(tt)))
    F[name] = dict(ri=ri, ro=ro, ci=robust(np.array(I)), co=robust(np.array(O)))
    # the pointers' tips: brass pixels with little brass around them (a disc of radius 14), one per cluster
    fr = conv(m.astype(float), 14); ys, xs = np.nonzero(m & (fr < tipth)); order = np.argsort(fr[ys, xs]); used = np.zeros(len(xs), bool); tips = []
    for i in order:
        if used[i]: continue
        used |= np.hypot(xs - xs[i], ys - ys[i]) < 14; tips.append((int(xs[i]), int(ys[i]), float(fr[ys[i], xs[i]])))
    tips = [q for q in tips if np.hypot(q[0] - cx, q[1] - cy) < ro[2] - 4]
    json.dump(tips, open(f'{name}-tips.json', 'w'))
    print(name, 'rim', [round(v, 1) for v in ro], 'ecliptic outer', [round(v, 1) for v in F[name]['co']], 'tips', len(tips))
json.dump(F, open('fits.json', 'w'), indent=1)
