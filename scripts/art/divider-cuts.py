"""Two pictures cut from the illumination's divider (web/src/v2/ornament/art/divider.webp, docs/AI_USE.md), for «حبر» alone (the council of 25
December 2026). Nothing is drawn here: every pixel is the divider's own.

  rosette.webp       its eight-pointed rosette alone, for the gold frame round the Quran's reading: cut as a picture of the whole divider it
                     had the ends of four branches beside it (the luxury critic, item 1). The branch is parted from it at the thinnest place of
                     the join, 3 pixels, and only what is joined to the rosette is kept.
  divider-five.webp  the divider with its four flowers beside the rosette, of six petals each, replaced by its own flower of five, from the
                     ends of its branches: white and pointed on the night's ground the six read as a six-pointed star (the same critic; the
                     rule: no mark that reads as another religion's).

Build time only (Pillow, numpy and scipy):  python3 -I scripts/art/divider-cuts.py
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'web/src/v2/ornament/art/divider.webp')
OUT = os.path.join(ROOT, 'web/src/theme/kit/art')
W, H = 690, 148
CUT = 272  # the last column of the branch, on the left; the other side is its mirror
SIX = (264, 52)  # the flower of six beside the rosette, on the left over the middle; the other three are its mirrors
FIVE = (175, 94)  # the flower of five, on the left under the middle, one petal up
REACH = 10.6  # a flower's petals end inside this


def rosette(a: np.ndarray) -> np.ndarray:
    r = a[:, CUT + 1 : W - CUT - 1].copy()
    parts, _ = ndimage.label(r[..., 3] > 24, structure=np.ones((3, 3)))
    own = ndimage.binary_dilation(parts == parts[H // 2, r.shape[1] // 2], structure=np.ones((3, 3)))
    r[~own] = 0
    return r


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


if __name__ == '__main__':
    src = np.array(Image.open(SRC).convert('RGBA'))
    assert src.shape == (H, W, 4)
    os.makedirs(OUT, exist_ok=True)
    for name, made in (('rosette', rosette(src)), ('divider-five', five(src))):
        path = os.path.join(OUT, f'{name}.webp')
        Image.fromarray(made).save(path, quality=92, alpha_quality=100, method=6, exact=False)
        print(os.path.relpath(path, ROOT), made.shape[1], '×', made.shape[0], os.path.getsize(path))
