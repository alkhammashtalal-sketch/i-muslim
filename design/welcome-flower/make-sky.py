# The clear sky round the island (relay/w1/topics/welcome-island.md item 2; Talal 15 December 10:45 and 10:48, option A):
# a tile of the flower-arch painting's own lapis, like the cloud's cream tile (make-art.py step 4).
#   python3 make-sky.py <web/public/art dir>      (Pillow 11 with WebP)
# The tile is the chain painting's own pixels, x 600-799, rows 680-879 of 1320 x 2857 (the sky under the cloud, which
# the page covers): every pixel lapis (b > r + 25, r + g + b < 420, r + g <= 150: no star, no gold), and of every such
# 200 x 200 window in rows 0-1700 the one whose mean is nearest the lapis of the patch's own place round the island
# (x 361-959, rows 0-233 at 440 pt; mean 20.9, 39.6, 83.3 against the tile's 19.7, 40.0, 84.3). Not recoloured, not
# scaled. The page lays it with its mirror images (four quarters of a 400 x 400 cell), so it tiles with no seam
# (web/src/v2/welcome/flower.ts SKY). Lossless WebP (VP8L, exact), read back equal to its source to the pixel.
import sys
from PIL import Image

OUT = sys.argv[1].rstrip('/') + '/'
SKY_BOX = (600, 680, 800, 880)
paint = Image.open(OUT + 'welcome-flower.webp').convert('RGB')
tile = paint.crop(SKY_BOX)
for r, g, b in tile.getdata():
    assert b > r + 25 and r + g + b < 420 and r + g <= 150, (r, g, b)
tile.save(OUT + 'welcome-flower-sky.webp', lossless=True, quality=100, method=6, exact=True)
assert list(Image.open(OUT + 'welcome-flower-sky.webp').convert('RGB').getdata()) == list(tile.getdata())
print('welcome-flower-sky.webp: 200 x 200, the painting\'s own lapis at', SKY_BOX)
