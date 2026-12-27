# KEPT, NOT USED: the first clear sky (15 December), a rectangle. make-clear.py took its place on 27 December.
# The clear sky round the island (relay/w1/topics/welcome-island.md item 2; Talal 15 December 10:45 and 10:48, option A):
# a piece of the flower-arch painting's own lapis, like the cloud's cream tile (make-art.py step 4).
#   python3 make-sky.py <web/public/art dir>      (Pillow 11 with WebP)
# The piece is the chain painting's own pixels, x 220-1119, rows 610-889 of 1320 x 2857 (the sky under the cloud, which
# the page covers): every pixel lapis (b > r + 25, r + g + b < 420, r + g <= 150: no star, no gold). It is wider and
# taller than any patch the page lays (the widest, the 13 mini's notch: 246 x 78 pt, 866 x 275 painting px), so the
# patch is one piece of sky with no seam; of the 900 x 280 windows in rows 300-2000 that are all lapis, the one whose
# mean is nearest the lapis of the patch's own place round the island (x 361-959, rows 0-233 at 440 pt: 20.9, 39.6,
# 83.3; this one 17.9, 39.0, 83.5). Not recoloured, not scaled. (A first try, a 200 x 200 piece laid with its mirror
# images, showed its mirroring on the 17 Pro Max simulator.) Lossless WebP (VP8L, exact), read back equal to its source.
import sys
from PIL import Image

OUT = sys.argv[1].rstrip('/') + '/'
SKY_BOX = (220, 610, 1120, 890)
paint = Image.open(OUT + 'welcome-flower.webp').convert('RGB')
piece = paint.crop(SKY_BOX)
for r, g, b in piece.getdata():
    assert b > r + 25 and r + g + b < 420 and r + g <= 150, (r, g, b)
piece.save(OUT + 'welcome-flower-sky-1215.webp', lossless=True, quality=100, method=6, exact=True)
assert list(Image.open(OUT + 'welcome-flower-sky-1215.webp').convert('RGB').getdata()) == list(piece.getdata())
print('welcome-flower-sky.webp:', piece.size, 'the painting\'s own lapis at', SKY_BOX)
