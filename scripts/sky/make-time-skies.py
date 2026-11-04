# «سماء» (add-on 0072-add140 §4, §5): the skies of the hours and the weather, cut from Poly Haven's pure-sky HDRIs
# (CC0; their tone-mapped JPGs from api.polyhaven.com/files/<name>): a band from about 2° to 50° above the horizon of
# the equirectangular image, as photographed (no drawing), resized, WebP.
#   python3 make-time-skies.py <dir of the four JPGs> [outDir]
import sys, os
from PIL import Image
src = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '../../web/public/sky')
# name, Poly Haven asset, the crop's centre in x (fraction of the width), output
CUTS = [
    ('fajr', 'belfast_sunset_puresky', 0.60),     # before sunrise: rose and lavender, the gold at the horizon
    ('maghrib', 'drackenstein_quarry_puresky', 0.45),  # after sunset: amber light and rays between the clouds
    ('day', 'citrus_orchard_puresky', 0.24),      # a clear blue day with white clouds
    ('cloudy', 'aristea_wreck_puresky', 0.62),    # a cloudy day (the weather's «غائم» and «ممطر»)
]
for name, asset, cx in CUTS:
    im = Image.open(os.path.join(src, f'{asset}.jpg')).convert('RGB')
    W, H = im.size
    y0, y1 = int(H * 0.22), int(H * 0.49)     # about 50° to 2° above the horizon (y = H/2)
    w = int((y1 - y0) * 1.45)
    x0 = max(0, min(W - w, int(W * cx - w / 2)))
    c = im.crop((x0, y0, x0 + w, y1)).resize((1160, 800), Image.LANCZOS)
    p = os.path.join(out, f'sky-{name}.webp'); c.save(p, 'WEBP', quality=86, method=6)
    print(name, asset, (x0, y0, x0 + w, y1), os.path.getsize(p) // 1024, 'KB')
