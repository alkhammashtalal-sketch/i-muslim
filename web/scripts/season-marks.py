"""The small lantern and the two small stars the widgets and the watch hang while an occasion is shown (occasions/season-windows.ts),
from the approved art as it is (src/v2/occasions-art/art: lamp2, fitr1, adha1), each with its chain cut short. Nothing is drawn.

  cd web && python3 scripts/season-marks.py            (needs Pillow)

It writes the widgets' and the watch's catalog images and Android's drawables. The proportions are the ones the code reads
(Theme.swift SeasonMark.ratio, SeasonMark.java): height over width.
"""
import json, os
from PIL import Image

WEB = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
# (name, art, where its body begins, how wide the picture is drawn at most: points by three)
MARKS = [('ramadan', 'lamp2', .27, 84), ('fitr', 'fitr1', .491, 90), ('adha', 'adha1', .491, 90)]
CHAIN = .42                                     # of the picture's width

for name, art, body, wide in MARKS:
    a = Image.open(f'{WEB}/src/v2/occasions-art/art/{art}.webp').convert('RGBA')
    a = a.crop(a.getbbox())
    a = a.crop((0, round(a.height * body) - round(a.width * CHAIN), a.width, a.height))
    a = a.resize((wide, round(a.height * wide / a.width)), Image.LANCZOS)
    print(name, a.size, round(a.height / a.width, 3))
    for cat in ('MuslimWidgets/Assets.xcassets', 'MuslimWatch/Assets.xcassets'):
        d = f'{WEB}/ios/App/{cat}/season-{name}.imageset'
        os.makedirs(d, exist_ok=True)
        a.save(f'{d}/season-{name}.png', compress_level=9)
        with open(f'{d}/Contents.json', 'w') as f:
            f.write(json.dumps({'images': [{'filename': f'season-{name}.png', 'idiom': 'universal'}], 'info': {'author': 'xcode', 'version': 1}}, indent=2, separators=(',', ' : ')) + '\n')
    a.save(f'{WEB}/android/app/src/main/res/drawable-nodpi/season_{name}.webp', lossless=True, method=6)
