#!/usr/bin/env python3
"""How far the occasion's ornament stands from the words of each widget, and how large it is, read off the real pictures.

  python3 web/scripts/season-gap.py <folder> --device promax|se --langs "ar en …" [--only "wird ayah-medium …"] [--json <file>]

The folder has five pictures of every widget, <name>-<size>-<lang>-<moment>-<device>-<kind>.png, by the widgets' own views (the branch
ios-sim-1224, scripts/ios-sim/widgets/SeasonRender.swift): `plain`, the day with no occasion; `ramadan` and `eidFitr`; `bare`, an
occasion's with its ornament drawn clear; `words`, the same without the medallion's art. The lantern is what differs between `ramadan` and
`bare`, the star what differs between `eidFitr` and `bare`: each is measured alone, and nothing is guessed. The ink they must keep away
from is that of `words`: every word, sign, badge and gold line that stands out of its ground, the widget's frame (the line they hang from)
excepted.

It ends with 1 when, in any widget, language or moment:
  near      the ornament is nearer than 6 points to that ink (or over it);
  speck     the lantern is under 22 points high, or the star under 8.5 wide;
  bare      there is none where one must hang, and the widget and language are not named in BARE below;
  extra     there is one where none may be (NEVER, BARE);
  lost      something else as large as a word differs from the plain picture;
  missing   a picture that was to be there is not. The widgets are the table's, the languages the call's: an empty folder fails.
The limits are the coordinator's (27 December 2026, 21:25), and are not raised: what fails in a language is made smaller or hidden there.
Needs Pillow, numpy and scipy.
"""
import argparse, json, pathlib, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

LEAST, HIGH, WIDE, FAR = 6.0, 22.0, 8.5, 30.0
KINDS = ('plain', 'bare', 'words', 'ramadan', 'eidFitr')
SIZE = {'promax': {'small': 170, 'medium': 364, 'large': 364}, 'se': {'small': 148, 'medium': 321, 'large': 321}}
EVERY = """next-small date-small tasbih-small adhkar-small name-small dayw-small wird-small khatma-small fasting-small fastlist-small share-small
ayah-medium hadith-medium name-medium salaf-medium qudsi-medium dayw-medium wird-medium fasting-medium fastlist-medium share-medium links-medium
adhkarlist-medium adhkarpage-medium times-large ayah-large hadith-large mawaqif-large adhkarlist-large adhkarpage-large name-large
name2-large salaf-large qudsi-large dayw-large links-large sun-sky-small sun-sky-medium sun-sky-large sun-lapis-small sun-lapis-medium
sun-lapis-large sun-gilded-small sun-gilded-medium sun-gilded-large sun-shamsa-small sun-shamsa-medium sun-shamsa-large""".split()
# no ornament in any language: words, signs or buttons fill its corner, or the place has none of the app's own frame
NEVER = {'dayw-small', 'adhkarlist-medium', 'adhkarpage-medium', 'links-large', 'sun-sky-small', 'sun-sky-medium', 'sun-sky-large', 'sun-lapis-small', 'sun-gilded-small',
         'sun-shamsa-small', 'sun-shamsa-medium', 'sun-shamsa-large'}
# a title too long for it in these languages, on every phone
BARE = {'next-small': 'vi', 'wird-small': 'ru sw so tl ml vi', 'fastlist-small': 'fr es ru so am tl pt it'}

# and at night alone: «الصيام» small is then the fasting's calendar itself
BARE_AT_NIGHT = {'fasting-small': BARE['fastlist-small']}
# by night two stars of the plain sky stand side by side beside the moon, 15.5 across together, and make way for the ornament: their place, in
# points, where no view writes in a language read from the left (from the right the prayer's name stands there: no exception in those)
TWO_STARS = {'sun-lapis-medium': (316, 28, 340, 48), 'sun-gilded-medium': (316, 28, 340, 48)}
FROM_THE_RIGHT = {'ar', 'ur', 'fa', 'ps', 'ku'}


def changed(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    return np.abs(a - b).max(2) > 30


def measure(occ: np.ndarray, bare: np.ndarray, words: Image.Image, k: float) -> dict:
    """The ornament's size in points and its distance from the ink; {} where there is none."""
    orn = changed(occ, bare)
    parts, n = nd.label(nd.binary_dilation(orn, iterations=max(1, int(round(k)))))
    if not n:
        return {}
    # the largest piece; a pixel elsewhere is the renderer's own unsteadiness, and anything larger there is `lost`
    orn &= parts == 1 + int(np.argmax(nd.sum_labels(orn, parts, range(1, n + 1))))
    if orn.sum() < 3:
        return {}
    ys, xs = np.nonzero(orn)
    box = {'w': round((xs.max() - xs.min() + 1) / k, 1), 'h': round((ys.max() - ys.min() + 1) / k, 1), 'x': round(xs.min() / k, 1), 'y': round(ys.min() / k, 1)}
    # from here on, the ornament and the FAR points round it
    pad = int(FAR * k)
    cut = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(words.width, xs.max() + pad + 1), min(words.height, ys.max() + pad + 1))
    orn = orn[cut[1]:cut[3], cut[0]:cut[2]]
    here = words.crop(cut)
    # the ground, without anything as thin as a letter; by colour, so the pale green of «صحيح» is seen on the paper
    ground = here.resize((max(1, here.width // 2), max(1, here.height // 2)), Image.BOX).filter(ImageFilter.MedianFilter(int(round(6 * k)) | 1))
    ink = np.abs(np.asarray(here, int) - np.asarray(ground.resize(here.size, Image.BILINEAR), int)).max(2) > 34
    # the frame it hangs from: no view writes in the outer fifteen points
    edge = 15.5 * k
    inner = Image.new('L', words.size)
    ImageDraw.Draw(inner).rounded_rectangle((edge, edge, words.width - edge, words.height - edge), 14 * k, fill=255)
    ink &= np.asarray(inner.crop(cut)) > 0
    parts, n = nd.label(ink, structure=np.ones((3, 3)))
    ink &= np.append(0, nd.sum_labels(ink, parts, range(1, n + 1)))[parts] >= 3 if n else ink
    gap = FAR if not ink.any() else min(FAR, float((nd.distance_transform_edt(~ink) / k)[orn].min()))
    return {**box, 'gap': round(gap, 1)}


def lost(plain: np.ndarray, bare: np.ndarray, k: float, stars: tuple = ()) -> bool:
    """Whether anything larger than a star of the sky differs between the plain day and the occasion's, its ornament apart. What is lighter
    and what is darker are taken apart: a star that moved a little is two stars, not one long word. `stars`: TWO_STARS."""
    more = (plain - bare).sum(2) > 0
    for side in (more, ~more):
        parts, _ = nd.label(nd.binary_dilation(changed(plain, bare) & side, iterations=max(1, int(round(k)))))
        for s in nd.find_objects(parts):
            y0, y1, x0, x1 = (v / k for v in (s[0].start, s[0].stop, s[1].start, s[1].stop))
            if max(y1 - y0, x1 - x0) > 13 and not (stars and x0 >= stars[0] and y0 >= stars[1] and x1 <= stars[2] and y1 <= stars[3]):
                return True
    return False


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('folder', type=pathlib.Path)
    ap.add_argument('--device', choices=SIZE, required=True)
    ap.add_argument('--langs', required=True)
    ap.add_argument('--only', default='', help='these widgets alone, by name or by name and size, as the renderer takes them')
    ap.add_argument('--moments', default='')
    ap.add_argument('--json', type=pathlib.Path)
    a = ap.parse_args()
    only = set(a.only.replace(',', ' ').split())
    widgets = [w for w in EVERY if not only or w in only or w.rsplit('-', 1)[0] in only]
    unknown = {o for o in only if not any(w == o or w.rsplit('-', 1)[0] == o for w in EVERY)}
    langs, moments = a.langs.replace(',', ' ').split(), a.moments.split() or (['day', 'night'] if a.device == 'promax' else ['day'])
    rows, bad = [], [f'{u}: no such widget' for u in sorted(unknown)]
    if not widgets or not langs:
        bad.append('nothing to look at')
    for w in widgets:
        for lang in langs:
            for moment in moments:
                name = f'{w}-{lang}-{moment}-{a.device}'
                files = {kind: a.folder / f'{name}-{kind}.png' for kind in KINDS}
                gone = [kind for kind, f in files.items() if not f.exists()]
                if gone:
                    bad.append(f'{name}: missing {" ".join(gone)}'); continue
                pics = {kind: Image.open(f).convert('RGB') for kind, f in files.items()}
                if len({p.size for p in pics.values()}) != 1:
                    bad.append(f'{name}: missing (the pictures are not of one size)'); continue
                k = pics['plain'].width / SIZE[a.device][w.rsplit('-', 1)[1]]
                px = {kind: np.asarray(p, int) for kind, p in pics.items()}
                if lost(px['plain'], px['bare'], k, TWO_STARS.get(w, ()) if moment == 'night' and lang not in FROM_THE_RIGHT else ()):
                    bad.append(f'{name}: lost')
                for kind in ('ramadan', 'eidFitr'):
                    r = measure(px[kind], px['bare'], pics['words'], k)
                    none = w in NEVER or lang in BARE.get(w, '').split() or (moment == 'night' and lang in BARE_AT_NIGHT.get(w, '').split())
                    word = ('' if none else 'bare') if not r else 'extra' if none else ' '.join(
                        x for x, y in (('near', r['gap'] < LEAST), ('speck', r['h'] < HIGH if kind == 'ramadan' else r['w'] < WIDE)) if y)
                    rows.append({'widget': w, 'lang': lang, 'moment': moment, 'device': a.device, 'kind': kind, 'none': not r, **r, 'word': word})
                    if r:
                        print(f'{name + "-" + kind:52} {r["w"]:5.1f} x {r["h"]:5.1f}  gap {r["gap"]:5.1f}  {word}')
                    else:
                        print(f'{name + "-" + kind:52} none  {word}')
                    if word:
                        bad.append(f'{name}-{kind}: {word}')
    if a.json:
        a.json.write_text(json.dumps(rows))
    hung = sum(not r['none'] for r in rows)
    print(f'== {a.device}: {len(widgets)} widgets, {len(langs)} languages, {len(rows)} measured, {hung} with an ornament, {len(rows) - hung} without, {len(bad)} wrong')
    for b in bad:
        print('  ' + b)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
