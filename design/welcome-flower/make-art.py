# B8 «القوس من الورد» (relay/w1/topics/welcome-flower-arch.md items 2–4): the flower-arch welcome's art, from Talal's two
# Gemini paintings (relay/w1/0072-review-queue/welcome-garden/flower-arch/, 1376 × 2978) and the medallion's cream tile.
#   python3 make-art.py <flower-arch dir> <web/public/art dir>      (Pillow 11 with WebP; numpy)
# 1. Each painting to 1320 × 2857 (the premium painting's size and shape, 0.462), Lanczos, as RGB.
# 2. The chain painting's pixel edit, documented: the painted chain above the lantern's hook ring taken out. The links
#    are x 652–667 in rows 0–269 (the ring itself rows 270–284, kept). The band x 650–669, rows 0–269, is filled 4 rows at
#    a time from the same rows of the lapis beside it: the horizontal offset (±22 to ±48 px) whose band holds lapis only
#    (b > r + 25, r + g + b < 420) and whose three columns outside each edge best match the target's (mean |Δ|); where
#    no such offset exists (rows 132–248, the flowers and stems beside the chain) each pixel takes the median of the
#    first 24 lapis pixels of its row at ±22–119 px. The band's two outer columns on each side are blended 1/3 and 2/3
#    into the original. 5,363 pixels change, all within x 650–669, rows 0–269. Those rows are seen only above an island
#    or a punch hole (rows 0–~42 on a 17 Pro Max), and there they are lapis: under the cutout and from its foot down the
#    page shows the painting's own chain again (3.).
# 3. The chain sprite: the chain painting's own pixels, x 644–675, rows 0–285 (the band and 6 px of lapis each side), shown
#    by the page from just under the cutout (web/src/v2/welcome/flower.ts).
# 4. The cream tile as it is (400 × 400, the painting's 1320 scale; its four quarters mirrored, so it tiles seamlessly).
# 5. The edge strip (B8, the 320/SE fix): 2 × 2857, column 0 the mean of the rosette painting's four left columns, column 1
#    of its four right ones, each smoothed down the rows by a 25-row running mean (edges held). Where the screen is wider
#    than the painting (the SE, 320 × 568, the iPad) the page lays it behind the painting over the painting's own rows,
#    so each row's band beside the painting is that row's own edge colour (lapis, the river, the meadow) and not one flat
#    lapis; the painting itself is not stretched, cropped or touched (welcome.css .wl-edge).
# Every file lossless WebP (VP8L, exact), like welcome-premium.webp; each read back equal to its source to the pixel.
import sys, numpy as np
from PIL import Image

SRC, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
X0, X1, Y1 = 650, 669, 269
lapis = lambda p: (p[..., 2] > p[..., 0] + 25) & (p.sum(-1) < 420)

def downscale(name):
    return Image.open(SRC + name).convert('RGB').resize((1320, 2857), Image.LANCZOS)

def unchain(C):
    out = C.copy()
    offs = list(range(22, 49)) + [-d for d in range(22, 49)]
    wide = list(range(22, 120)) + list(range(-120, -21))
    for y0 in range(0, Y1 + 1, 4):
        y1 = min(y0 + 4, Y1 + 1)
        tl, tr = C[y0:y1, X0 - 3:X0], C[y0:y1, X1 + 1:X1 + 4]
        best = None
        for dx in offs:
            if not lapis(C[y0:y1, X0 + dx:X1 + 1 + dx]).all():
                continue
            e = np.abs(C[y0:y1, X0 - 3 + dx:X0 + dx] - tl).mean() + np.abs(C[y0:y1, X1 + 1 + dx:X1 + 4 + dx] - tr).mean()
            if best is None or e < best[0]:
                best = (e, dx)
        if best:
            out[y0:y1, X0:X1 + 1] = C[y0:y1, X0 + best[1]:X1 + 1 + best[1]]
            continue
        for x in range(X0, X1 + 1):
            for y in range(y0, y1):
                c = [C[y, x + d] for d in wide if lapis(C[y, x + d])][:24]
                out[y, x] = np.median(c, axis=0) if c else C[y, x]
    for x, w in ((X0, 1 / 3), (X0 + 1, 2 / 3), (X1, 1 / 3), (X1 - 1, 2 / 3)):
        out[:Y1 + 1, x] = w * out[:Y1 + 1, x] + (1 - w) * C[:Y1 + 1, x]
    return np.clip(np.rint(out), 0, 255).astype(np.uint8)

def save(img, name):
    img.save(OUT + name, lossless=True, quality=100, method=6, exact=True)
    back = np.asarray(Image.open(OUT + name).convert('RGB'))
    assert (back == np.asarray(img)).all(), name
    print(name, img.size)

chain = downscale('painting-flower-arch-chain.png')
rosette = downscale('painting-flower-arch-rosette.png')
C = np.asarray(chain).astype(float)
base = unchain(C)
changed = np.abs(base.astype(int) - np.asarray(chain).astype(int)).sum(2) > 0
ys, xs = np.where(changed)
print('unchain:', int(changed.sum()), 'px within x', xs.min(), '-', xs.max(), 'rows', ys.min(), '-', ys.max())
save(Image.fromarray(base), 'welcome-flower.webp')
save(rosette, 'welcome-flower-rosette.webp')
save(chain.crop((644, 0, 676, 286)), 'welcome-flower-chain.webp')
R = np.asarray(rosette).astype(float)
def runmean(v, n=25):
    pad = np.concatenate([np.repeat(v[:1], n // 2, 0), v, np.repeat(v[-1:], n // 2, 0)])
    c = np.cumsum(np.concatenate([np.zeros((1, 3)), pad]), 0)
    return (c[n:] - c[:-n]) / n
edge = np.stack([runmean(R[:, :4].mean(1)), runmean(R[:, -4:].mean(1))], 1)
save(Image.fromarray(np.clip(np.rint(edge), 0, 255).astype(np.uint8)), 'welcome-flower-edge.webp')
save(Image.open(SRC + 'cream_tile.png').convert('RGB'), 'welcome-flower-cream.webp')
