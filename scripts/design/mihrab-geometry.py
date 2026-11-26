"""The seeded parts of the approved home «السماء في المحراب» (add-on 0072-add255 §2), from the board's own generators
(relay/w1/0072-review-queue/home-final/src): the three mountain ridges (gen4.ridge_d), the stars of each sky state
(gen5.merged_sky2) and of the Name's niche (gen6.niche_svg). They use Python's seeded random, which TypeScript cannot
replay, so they are written out once here. Everything else of the board is ported as maths (web/src/v2/home/mihrab/).
The board's Arch (gen3) is also written out for a few cases, so the TypeScript port is tested against it.
   python3 -I scripts/design/mihrab-geometry.py > web/src/v2/home/mihrab/geometry.gen.json
"""
import json, math, random

HB = 600
DY = HB - 556

def ridge_d(seed, base, amp, h):  # gen4.ridge_d, as it is
    r = random.Random(seed); pts = []; y = base
    for x in range(0, 441, 10):
        y = max(base - amp, min(base + amp * .3, y + r.uniform(-amp * .28, amp * .28)))
        pts.append(f'{x} {y:.1f}')
    return f'M0 {h} L{" L".join(pts)} L440 {h} Z'

def sky_stars(n):  # gen5.merged_sky2's stars, as they are
    rng = random.Random(5)
    return [[round(rng.uniform(40, 390), 1), round(rng.uniform(70, 470 + DY), 1), rng.choice([.6, .8, 1, 1.3]), rng.choice([.4, .6, .85, 1])] for _ in range(n)]

def niche_stars():  # gen6.niche_svg's stars, as they are
    rng = random.Random(11); out = []
    for _ in range(110):
        x, y = rng.uniform(30, 360), rng.uniform(40, 375)
        if 95 < x < 295 and 80 < y < 290:
            continue
        out.append([round(x, 1), round(y, 1), round(rng.choice([.6, .8, 1, 1.3]), 1), rng.choice([.4, .6, .85, 1])])
    return out

# gen3.Arch, for the port's test
def cubic(p0, p1, p2, p3, n=60):
    out = []
    for i in range(n + 1):
        t = i / n; u = 1 - t
        out.append((u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0], u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
    return out

def resample(poly, n):
    d = [0.0]
    for a, b in zip(poly, poly[1:]):
        d.append(d[-1] + math.dist(a, b))
    L = d[-1]; out = []; j = 0
    for i in range(n + 1):
        s = L * i / n
        while j < len(d) - 2 and d[j + 1] < s:
            j += 1
        seg = d[j + 1] - d[j] or 1
        t = (s - d[j]) / seg
        out.append((poly[j][0] + (poly[j+1][0] - poly[j][0]) * t, poly[j][1] + (poly[j+1][1] - poly[j][1]) * t))
    return out, L

class Arch:
    def __init__(self, cx, spring, hw, apex, bottom, lobes=14, depth=7, interior=None):
        self.cx, self.spring, self.hw, self.apex, self.bottom, self.depth = cx, spring, hw, apex, bottom, depth
        sx = hw / 177; sy = (spring - apex) / 192
        P = lambda dx, dy: (cx + dx * sx, spring - dy * sy)
        right = cubic(P(177, 0), P(177, 80), P(115, 132), P(47, 154)) + cubic(P(47, 154), P(25, 161), P(9, 172), P(0, 192))[1:]
        left = [(2 * cx - x, y) for x, y in right]
        self.smooth = left + right[::-1][1:]
        self.inner = interior or (cx, spring + 60)
        self.lobes = lobes
    def normal_in(self, pts, i):
        a = pts[max(i - 1, 0)]; b = pts[min(i + 1, len(pts) - 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]; L = math.hypot(tx, ty) or 1
        n1 = (-ty / L, tx / L)
        p = pts[i]; v = (self.inner[0] - p[0], self.inner[1] - p[1])
        return n1 if n1[0] * v[0] + n1[1] * v[1] > 0 else (-n1[0], -n1[1])
    def cusped_d(self, close_bottom=True):
        pts, _ = resample(self.smooth, self.lobes)
        dense, _ = resample(self.smooth, self.lobes * 8)
        d = f'M{self.cx - self.hw:.2f} {self.bottom:.2f} L{pts[0][0]:.2f} {pts[0][1]:.2f}'
        for i in range(self.lobes):
            a, b = pts[i], pts[i + 1]
            n = self.normal_in(dense, i * 8 + 4)
            m = ((a[0] + b[0]) / 2 - n[0] * self.depth * 2, (a[1] + b[1]) / 2 - n[1] * self.depth * 2)
            d += f' Q{m[0]:.2f} {m[1]:.2f} {b[0]:.2f} {b[1]:.2f}'
        d += f' L{self.cx + self.hw:.2f} {self.bottom:.2f}'
        return d + (' Z' if close_bottom else '')
    def offset_d(self, off, close_bottom=False):
        dense, _ = resample(self.smooth, 160)
        pts = []
        for i, p in enumerate(dense):
            n = self.normal_in(dense, i)
            pts.append((p[0] - n[0] * off, p[1] - n[1] * off))
        x0, x1 = self.cx - self.hw - off, self.cx + self.hw + off
        b = self.bottom + (off if close_bottom else 0)
        poly = [(x0, b)] + pts + [(x1, b)]
        return 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in poly) + (' Z' if close_bottom else '')

hero = Arch(215, 316, 176, 134, HB, lobes=6, depth=10)
niche = Arch(195, 178, 166, 46, 378, lobes=6, depth=9, interior=(195, 290))
print(json.dumps({
    '_about': 'scripts/design/mihrab-geometry.py: the seeded parts of the board HomeFinal2 (add-on 0072-add255 §2); do not edit by hand',
    'ridges': [ridge_d(4, 520 + DY, 17, HB), ridge_d(9, 536 + DY, 12, HB), ridge_d(15, 548 + DY, 8, HB)],
    'stars': {'fajr': sky_stars(90), 'dusk': sky_stars(25), 'night': sky_stars(140)},
    'nicheStars': niche_stars(),
    'check': {
        'heroCusped': hero.cusped_d(), 'heroOpen': hero.cusped_d(False), 'heroOffset': hero.offset_d(16),
        'nicheCusped': niche.cusped_d(), 'nicheOffset': niche.offset_d(6, True),
    },
}, ensure_ascii=False))
