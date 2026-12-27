"""The app icon of Ramadan and of the two Eids (Talal, 27 December 2026 15:30: «حتى أيقونة التطبيق لو تسوي لها شيء لرمضان
وتتعدل تلقائيا مع دخلة رمضان أو العيد … وبعد العيد وبعد رمضان وكذا خلاص ترجع زي ما كانت»).

Nothing is generated and no letter is drawn: Talal's approved icon «المورّقة» as it is (web/ios/…/AppIcon.appiconset, its
light and dark pictures), and in its arch, where one small star of the ground stood, the approved ornament of the occasion
(web/src/v2/occasions-art/art, 24 December): the gold lantern lamp2 in Ramadan with the crescent a little brighter, the
turquoise star fitr1 on the Eids with the sun lit («الشمس في الأيقونة تضيء في العيدين»). A lamp in the point of an arch is the
old picture of the mihrab's lamp. The word «مسلم», the arch, the crescent, the sun and the flowers do not move.

  cd web && python3 scripts/occasion-icons.py [sheet.png]      (needs Pillow, numpy and OpenCV)

It writes: the iPhone's two alternate icon sets (AppIconRamadan, AppIconEid: light and dark), the app's own two small
pictures (public/app-icons), and Android's two launcher icons (the same place and size as android-launcher-icon.mjs gives
the ordinary one: the painting 68 dp wide in the middle of the 108 dp layer, over the same lapis).
"""
import json, os, sys
import cv2, numpy as np
from PIL import Image, ImageDraw

WEB = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
CAT = f'{WEB}/ios/App/App/Assets.xcassets'
RES = f'{WEB}/android/app/src/main/res'
TOP = 156                                       # the arch's inner point, where the chain hangs
DENSITIES = {'ldpi': .75, 'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

def art(n):
    i = Image.open(f'{WEB}/src/v2/occasions-art/art/{n}.webp').convert('RGBA')
    return i.crop(i.getbbox())

def heal(im, cx, cy, r):
    """takes one small star off the ground, so that nothing stands behind the ornament"""
    a = cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
    p = a[cy - r - 4:cy + r + 4, cx + 90 - r - 4:cx + 90 + r + 4].copy()
    m = np.zeros(p.shape[:2], np.uint8)
    cv2.circle(m, (r + 4, r + 4), r, 255, -1)
    return Image.fromarray(cv2.cvtColor(cv2.seamlessClone(p, a, m, (cx, cy), cv2.NORMAL_CLONE), cv2.COLOR_BGR2RGB))

def glow(im, cx, cy, r, col, wide, core=0., rc=1):
    """a lamp's light on lapis: the blue itself grows brighter and stays blue, and only by the flame does it turn to gold"""
    y, x = np.mgrid[0:256, 0:256].astype(np.float32) * 4 + 2
    d = np.sqrt((x - cx) ** 2 + (y - cy) ** 2)
    up = lambda g: cv2.resize(g.astype(np.float32), (1024, 1024), interpolation=cv2.INTER_CUBIC)[..., None]
    w, k = up(np.clip(1 - d / r, 0, 1) ** 1.6 * wide), up(np.clip(1 - d / rc, 0, 1) ** 2 * core)
    a, c = np.asarray(im).astype(np.float32) / 255, np.array(col, np.float32) / 255
    a = a * (1 + w) + np.array([.035, .05, .10], np.float32) * w
    a = a * (1 - k) + (1 - (1 - a) * (1 - c)) * k
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))

def lit(a):
    """the lantern burning: its bright warm panes raised, and the gold a little, to be seen at the size of a finger"""
    a = np.asarray(a).astype(np.float32)
    rgb = a[..., :3] / 255
    warm = np.clip((rgb[..., 0] - rgb[..., 2] - .18) * 2.2, 0, 1) * np.clip((rgb.max(-1) - .45) * 2.4, 0, 1)
    y = np.arange(a.shape[0])[:, None] / a.shape[0]
    k = (warm * np.clip(1 - np.abs(y - .70) / .16, 0, 1))[..., None] * .55
    rgb = 1 - (1 - rgb) * (1 - k * np.array([1, .80, .38], np.float32))
    a[..., :3] = np.clip(rgb * 1.16 + .015, 0, 1) * 255
    return Image.fromarray(a.astype(np.uint8))

def vivid(a, k):
    a = np.asarray(a).astype(np.float32)
    m = a[..., :3].mean(-1, keepdims=True)
    a[..., :3] = np.clip(m + (a[..., :3] - m) * k + 8, 0, 255)
    return Image.fromarray(a.astype(np.uint8))

def hang(im, a, cut, chain, body, shadow=.45):
    """the ornament under its own chain, shortened: `chain` px of it, then the body (from `cut` of the picture down)"""
    s = body / (a.height - cut)
    p = a.crop((0, cut - round(chain / s), a.width, a.height))
    p = p.resize((round(p.width * s), round(p.height * s)), Image.LANCZOS)
    lay = Image.new('RGBA', im.size, (0, 0, 0, 0))
    lay.paste(p, (round(512 - p.width / 2), TOP))
    sh = cv2.GaussianBlur(np.roll(np.asarray(lay)[..., 3], 8, 0), (0, 0), 9).astype(np.float32) / 255 * shadow
    b = np.asarray(im).astype(np.float32) * (1 - sh[..., None] * np.array([1, 1, .85], np.float32))
    im = Image.fromarray(b.astype(np.uint8)).convert('RGBA')
    im.alpha_composite(lay)
    return im.convert('RGB')

def ramadan(base):
    chain, body = 44, 368
    im = glow(heal(base, 512, 312, 34), 512, TOP + chain + body * .60, 400, (255, 190, 96), 1.05, .50, 200)
    im = glow(im, 165, 665, 230, (255, 220, 150), .6)
    a = art('lamp2')
    return hang(im, lit(a), round(a.height * .27), chain, body)

def eid(base):
    chain, body = 78, 262
    im = glow(heal(base, 512, 312, 34), 872, 672, 330, (255, 206, 104), 1.0, .50, 190)
    im = glow(im, 512, TOP + chain + body * .45, 330, (255, 226, 170), .6)
    a = art('fitr1')
    return hang(im, vivid(a, 1.45), round(a.height * .491), chain, body)

def android(im, name):
    """the painting 68 dp wide in the middle of the 108 dp layer (the app needs Android 10: every launcher reads this one)"""
    for d, k in DENSITIES.items():
        side, full = round(68 * k), round(108 * k)
        o = Image.new('RGBA', (full, full), (0, 0, 0, 0))
        o.paste(im.resize((side, side), Image.LANCZOS), ((full - side) // 2,) * 2)
        o.save(f'{RES}/mipmap-{d}/ic_launcher_{name}_foreground.webp', quality=90, method=6)

def main():
    light = Image.open(f'{CAT}/AppIcon.appiconset/AppIcon.png').convert('RGB')
    dark = Image.open(f'{CAT}/AppIcon.appiconset/AppIcon-dark.png').convert('RGB')
    shown = [light, dark]
    for name, draw in (('Ramadan', ramadan), ('Eid', eid)):
        day, night = draw(light), draw(dark)
        shown += [day, night]
        d = f'{CAT}/AppIcon{name}.appiconset'
        os.makedirs(d, exist_ok=True)
        day.save(f'{d}/AppIcon{name}.png', compress_level=9)
        night.save(f'{d}/AppIcon{name}-dark.png', compress_level=9)
        one = lambda f, **more: {**more, 'filename': f, 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'}
        images = [one(f'AppIcon{name}.png'), one(f'AppIcon{name}-dark.png', appearances=[{'appearance': 'luminosity', 'value': 'dark'}])]
        with open(f'{d}/Contents.json', 'w') as f:
            f.write(json.dumps({'images': images, 'info': {'author': 'xcode', 'version': 1}}, indent=2, separators=(',', ' : ')) + '\n')
        day.resize((320, 320), Image.LANCZOS).save(f'{WEB}/public/app-icons/{name.lower()}.webp', quality=86, method=6)
        android(day, name.lower())
    if len(sys.argv) > 1:
        m = Image.new('L', (1024, 1024), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, 1023, 1023), 229, fill=255)
        o = Image.new('RGB', (1980, 1010), '#e9e4d8')
        for i, im in enumerate(shown):
            q = im.copy()
            q.putalpha(m)
            x, y = 20 + (i // 2) * 650, 20 + (i % 2) * 495
            for size, at in ((400, (x, y)), (180, (x + 420, y)), (120, (x + 420, y + 195)), (60, (x + 420, y + 330))):
                a = q.resize((size, size), Image.LANCZOS)
                o.paste(a, at, a)
        o.save(sys.argv[1])

if __name__ == '__main__':
    main()
