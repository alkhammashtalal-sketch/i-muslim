"""Three pictures cut from the illumination's divider and its headpiece (web/src/v2/ornament/art/divider.webp and headpiece.webp,
docs/AI_USE.md), for «حبر» alone (the council of 25 December 2026). Nothing is drawn here: every pixel is the picture's own.

  rosette.webp       its eight-pointed rosette alone, for the gold frame round the Quran's reading: cut as a picture of the whole divider it
                     had the ends of four branches beside it (the luxury critic, item 1). The branch is parted from it at the thinnest place of
                     the join, 3 pixels, and only what is joined to the rosette is kept.
                     Its eight heads, each a leaf of three lobes on a neck, are left out too: enlarged, one could be read as a small cross, and
                     the board's rosette has none (the luxury critic, the fourth round). Each petal ends in the point its own two edges meet at.
  divider-five.webp  the divider with its four flowers beside the rosette, of six petals each, replaced by its own flower of five, from the
                     ends of its branches: white and pointed on the night's ground the six read as a six-pointed star (the same critic; the
                     rule: no mark that reads as another religion's).
  headpiece-five.webp  the headpiece, its one white flower of six petals at each side replaced by the flower of five lower on the same branch,
                     for the same reason. Its other white flowers have five; its corner (corner.webp) and the ring (ring.webp) have none of six.

Build time only (Pillow, numpy and scipy):  python3 -I scripts/art/divider-cuts.py
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'web/src/v2/ornament/art/divider.webp')
HEAD = os.path.join(ROOT, 'web/src/v2/ornament/art/headpiece.webp')
OUT = os.path.join(ROOT, 'web/src/theme/kit/art')
W, H = 690, 148
CUT = 272  # the last column of the branch, on the left; the other side is its mirror
TIP = 62.5  # from the rosette's middle, where the two edges of a petal meet: its heads begin there
SIX = (264, 52)  # the flower of six beside the rosette, on the left over the middle; the other three are its mirrors
FIVE = (175, 94)  # the flower of five, on the left under the middle, one petal up
REACH = 10.6  # a flower's petals end inside this
# in the headpiece, at each side: the flower of six, and the flower of five under it on the branch, each held from its lower inner petal
HEAD_FLOWERS = (((16, 223), (16, 494)), ((1273, 223), (1273, 494)))


def rosette(a: np.ndarray) -> np.ndarray:
    r = a[:, CUT + 1 : W - CUT - 1].copy()
    parts, _ = ndimage.label(r[..., 3] > 24, structure=np.ones((3, 3)))
    own = ndimage.binary_dilation(parts == parts[H // 2, r.shape[1] // 2], structure=np.ones((3, 3)))
    r[~own] = 0
    # the heads: past the point where a petal's edges, 45 degrees each, meet on its axis; the same at every axis, 45 degrees apart
    y, x = np.mgrid[0 : r.shape[0], 0 : r.shape[1]]
    y, x = y - (r.shape[0] - 1) / 2, x - (r.shape[1] - 1) / 2
    keep = np.ones(r.shape[:2])
    for k in range(8):
        t = np.pi * k / 4
        out, side = x * np.sin(t) + y * np.cos(t), np.abs(x * np.cos(t) - y * np.sin(t))
        tip = np.clip(TIP + 0.5 - out - side, 0, 1)
        keep = np.where((out > TIP - 6) & (side < 12), np.minimum(keep, tip), keep)
    r[..., 3] = np.round(r[..., 3] * keep)
    r[r[..., 3] == 0] = 0
    at = np.nonzero(r[..., 3])
    return r[at[0].min() : at[0].max() + 1, at[1].min() : at[1].max() + 1]


def five(a: np.ndarray) -> np.ndarray:
    out = a.copy()
    y, x = np.mgrid[-11:12, -11:12]
    away = np.hypot(x, y)
    fx, fy = FIVE
    flower = a[fy - 11 : fy + 12, fx - 11 : fx + 12].copy()
    # its own petals, and not the branch that ends at two of them
    flower[(away > REACH) | ((x < -5) & (y < -3)) | ((x > 5) & (y > 4))] = 0
    for right in (False, True):
        for under in (False, True):
            cx, cy = (W - 1 - SIX[0] if right else SIX[0]), (H - SIX[1] if under else SIX[1])
            spot = out[cy - 11 : cy + 12, cx - 11 : cx + 12]
            red, green, blue = (spot[..., i].astype(int) for i in range(3))
            branch = (red - green > 26) & (red - blue > 46) & (away > 5)
            spot[(away <= REACH) & ~branch] = 0
            f = flower[::-1] if under else flower
            f = f[:, ::-1] if right else f
            under_it = Image.fromarray(spot)
            under_it.alpha_composite(Image.fromarray(f))
            out[cy - 11 : cy + 12, cx - 11 : cx + 12] = np.array(under_it)
    return out


def head_five(a: np.ndarray) -> np.ndarray:
    out, size, wide = a.copy(), 17, a.shape[1]
    y, x = np.mgrid[-size : size + 1, -size : size + 1]
    away = np.hypot(x, y)

    def spot(img, c):
        xs = np.arange(c[0] - size, c[0] + size + 1)
        inside = (xs >= 0) & (xs < wide)
        s = img[c[1] - size : c[1] + size + 1][:, np.clip(xs, 0, wide - 1)].copy()
        s[:, ~inside] = 0
        return s, xs[inside], inside

    def stem(s, beyond):
        """The coral and gold that goes on past the window: the flower's stem, and not a petal's own rosy edge."""
        red, green, blue, alpha = (s[..., i].astype(int) for i in range(4))
        parts, _ = ndimage.label((red - green > 18) & (red - blue > 32) & (alpha > 8) & (away > beyond), structure=np.ones((3, 3)))
        on = set(np.unique(np.concatenate([parts[0], parts[-1], parts[:, 0], parts[:, -1]]))) - {0}
        return np.isin(parts, list(on))

    for six, five_ in HEAD_FLOWERS:
        flower, _, _ = spot(a, five_)
        flower[(away > 15.6) | stem(flower, 10)] = 0
        parts, _ = ndimage.label(flower[..., 3] > 8, structure=np.ones((3, 3)))
        flower[parts != parts[size, size]] = 0
        under, xs, inside = spot(out, six)
        under[(away <= 16.8) & ~stem(under, 7.5)] = 0
        made = Image.fromarray(under)
        made.alpha_composite(Image.fromarray(flower))
        out[six[1] - size : six[1] + size + 1, xs] = np.array(made)[:, inside]
    return out


if __name__ == '__main__':
    src = np.array(Image.open(SRC).convert('RGBA'))
    head = np.array(Image.open(HEAD).convert('RGBA'))
    assert src.shape == (H, W, 4) and head.shape == (616, 1290, 4)
    os.makedirs(OUT, exist_ok=True)
    for name, made in (('rosette', rosette(src)), ('divider-five', five(src)), ('headpiece-five', head_five(head))):
        path = os.path.join(OUT, f'{name}.webp')
        Image.fromarray(made).save(path, quality=92, alpha_quality=100, method=6, exact=False)
        print(os.path.relpath(path, ROOT), made.shape[1], '×', made.shape[0], os.path.getsize(path))
