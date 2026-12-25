# B8 «القوس من الورد»: the iPhone launch screen for the flower arch, written into web/ios only when the flower arch is
# made the default (web/e2e/first-screen-lock.json, welcome-flower-140.launch.shipped), and for a simulator build of the
# measurement (b8 sim/build.sh, put back after it). Never on its own while premium is the default.
#   python3 flip-launch.py <web dir> <launch@3x.png> <launch@2x.png> <welcome-flower-edge.webp>
# 1. LaunchWelcomeFull.imageset: the chain top as @3x (the island and notch iPhones but the XR and the 11), the rosette
#    top as @2x (the SE, the iPads, the XR and the 11), both drawn by web/scripts/launch-image.mjs.
# 2. LaunchWelcomeEdge.imageset: the painting's edge strip (2 × 2857, make-art.py step 5) as a PNG, its pixels the same.
# 3. LaunchScreen.storyboard: an image view of that strip behind the painting's, from the screen's left edge to its right
#    and from the painting's top to its foot, stretched (scaleToFill) as the page stretches it (.wl-edge, 100% 100%): on
#    a screen wider than the painting the bands beside it are its rows' own edge colours in the launch screen too, so
#    they do not change when the page takes over. Where the painting fills the width the view is behind it, unseen.
import json, shutil, sys
from pathlib import Path
from PIL import Image

WEB, AT3, AT2, EDGE = (Path(a) for a in sys.argv[1:5])
ASSETS = WEB / 'ios/App/App/Assets.xcassets'
BOARD = WEB / 'ios/App/App/Base.lproj/LaunchScreen.storyboard'
info = {'author': 'xcode', 'version': 1}

full = ASSETS / 'LaunchWelcomeFull.imageset'
shutil.copyfile(AT3, full / 'launch-welcome@3x.png')
shutil.copyfile(AT2, full / 'launch-welcome@2x.png')
(full / 'Contents.json').write_text(json.dumps({'images': [
    {'filename': 'launch-welcome@2x.png', 'idiom': 'universal', 'scale': '2x'},
    {'filename': 'launch-welcome@3x.png', 'idiom': 'universal', 'scale': '3x'}], 'info': info}, indent=2) + '\n')

edge = ASSETS / 'LaunchWelcomeEdge.imageset'
edge.mkdir(exist_ok=True)
img = Image.open(EDGE).convert('RGB')
img.save(edge / 'launch-edge.png')
assert list(Image.open(edge / 'launch-edge.png').convert('RGB').getdata()) == list(img.getdata())
(edge / 'Contents.json').write_text(json.dumps({'images': [{'filename': 'launch-edge.png', 'idiom': 'universal'}], 'info': info}, indent=2) + '\n')

s = BOARD.read_text()
if 'LaunchWelcomeEdge' not in s:
    view = ('                            <imageView userInteractionEnabled="NO" contentMode="scaleToFill" image="LaunchWelcomeEdge" '
            'translatesAutoresizingMaskIntoConstraints="NO" id="Lw0-61-Edg">\n'
            '                                <rect key="frame" x="0.0" y="0.0" width="375" height="667"/>\n'
            '                            </imageView>\n')
    s = s.replace('                        <subviews>\n', '                        <subviews>\n' + view, 1)
    cons = ''.join(f'                            <constraint firstItem="Lw0-61-Edg" firstAttribute="{a}" secondItem="{b}" secondAttribute="{a}" id="Lw0-61-e{k}0"/>\n'
                   for a, b, k in (('leading', 'Lw0-61-Sky', 'L'), ('trailing', 'Lw0-61-Sky', 'R'), ('top', 'snD-IY-ifK', 'T'), ('bottom', 'snD-IY-ifK', 'B')))
    anchor = '                            <constraint firstItem="snD-IY-ifK" firstAttribute="centerX"'
    assert anchor in s
    s = s.replace(anchor, cons + anchor, 1)
    s = s.replace('        <image name="LaunchWelcomeFull"', f'        <image name="LaunchWelcomeEdge" width="{img.width}" height="{img.height}"/>\n        <image name="LaunchWelcomeFull"', 1)
    BOARD.write_text(s)
print('launch screen: the flower arch written into', WEB / 'ios')
