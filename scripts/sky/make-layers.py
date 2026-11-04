# «سماء» options: the image layers the sky draws, as WebP in web/public/sky/ (fetched only when an option is chosen).
#   python3 make-layers.py <downloads-dir> <r3-src-dir> <retes-dir> [outDir]     (numpy, pillow with WebP)
# <downloads-dir>: milkyway_2020_4k.tif (NASA SVS 4851 «Deep Star Maps 2020», milkyway_2020_4k.exr converted by macOS
#   `sips -s format tiff`: big-endian, uncompressed, float16 RGB, linear light), lroc_color_poles_1k.jpg (NASA SVS 4720 «CGI Moon Kit»). <r3-src-dir>: the approved r3 layers
#   (astro.png: Muhammad Zaman's ring, Met 63.166 CC0; the Poly Haven CC0 clouds). <retes-dir>: rete-khalil.png and
#   rete-maghribi.png from recut.py → grade.py → clean.py (the Smithsonian's full-size TIFFs, CC0).
import sys, os, numpy as np
from PIL import Image
dl, r3, retes = sys.argv[1:4]
out = sys.argv[4] if len(sys.argv) > 4 else os.path.join(os.path.dirname(__file__), '../../web/public/sky')
os.makedirs(out, exist_ok=True)
def save(im, name, **kw):
    p = os.path.join(out, name); im.save(p, 'WEBP', method=6, **kw); print(name, im.size, os.path.getsize(p) // 1024, 'KB')

# The Milky Way (linear light in the EXR): a soft asinh stretch so the band reads on a phone, 2048 x 1024, colour kept.
# Equirectangular, centred on 0h, right ascension increasing to the left (SVS 4851).
import struct
def float_tiff(path):
    f = open(path, 'rb').read(); bo = '<' if f[:2] == b'II' else '>'
    off = struct.unpack(bo + 'I', f[4:8])[0]; n = struct.unpack(bo + 'H', f[off:off + 2])[0]; T = {}
    for i in range(n):
        e = f[off + 2 + 12 * i:off + 14 + 12 * i]; tag, typ, cnt = struct.unpack(bo + 'HHI', e[:8]); sz = {3: 2, 4: 4}.get(typ, 1)
        T[tag] = struct.unpack(bo + {3: 'H', 4: 'I'}[typ] * cnt, e[8:8 + sz * cnt] if sz * cnt <= 4 else f[struct.unpack(bo + 'I', e[8:12])[0]:][:sz * cnt]) if typ in (3, 4) else None
    w, h = T[256][0], T[257][0]; assert T[259][0] == 1 and T[258][0] == 16 and T[339][0] == 3
    raw = b''.join(f[o:o + c] for o, c in zip(T[273], T[279]))
    return np.frombuffer(raw, dtype=bo + 'f2').reshape(h, w, 3).astype(np.float32)
a = float_tiff(os.path.join(dl, 'milkyway_2020_4k.tif'))
a = a.reshape(1024, 2, 2048, 2, 3).mean((1, 3))  # 2 x 2 average to 2048 x 1024 (linear light)
lum = a.mean(-1, keepdims=True); hi = np.percentile(lum, 99.95)
k = 12.0
s = np.arcsinh(k * np.clip(lum / hi, 0, 4)) / np.arcsinh(k)
col = a / np.maximum(lum, 1e-4) * s
save(Image.fromarray((np.clip(col, 0, 1) * 255).round().astype(np.uint8)), 'milkyway.webp', quality=90)

# The Moon's colour map (equirectangular, 0° longitude in the middle), as it is.
save(Image.open(os.path.join(dl, 'lroc_color_poles_1k.jpg')).convert('RGB'), 'moon-lroc.webp', quality=92)

# The approved r3 layers, as they are, in WebP (alpha kept exactly).
for src, name in [('astro.png', 'zaman-ring.webp'), ('kl-night2.png', 'cloud-kl-night.webp'), ('rg-cloud2.png', 'cloud-rg-night.webp'), ('kl-day.png', 'cloud-kl-day.webp'), ('rg-day.png', 'cloud-rg-day.webp')]:
    save(Image.open(os.path.join(r3, src)).convert('RGBA'), name, quality=92, alpha_quality=100)
for n in ['khalil', 'maghribi']:
    save(Image.open(os.path.join(retes, f'rete-{n}.png')).convert('RGBA'), f'rete-{n}.webp', quality=94, alpha_quality=100)
