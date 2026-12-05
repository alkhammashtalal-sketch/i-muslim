#!/usr/bin/env python3
# The iOS simulator's notification settings for one app, as the «سماح» of the system's question leaves them (add-on
# 0072-add286 §5: the shot of a goal's reminder arriving, in a headless simulator where nobody can tap the question).
# `simctl privacy` has no notifications service; the phone keeps each app's entry in BulletinBoard's
# VersionedSectionInfo.plist as an archived BBSectionInfo. This copies a system app's entry (its shape as this iOS
# writes it), names it for the app, and marks it allowed with banners, sounds, the lock screen and the list, as the
# applesimutils tool does. Run with the simulator shut down; only the simulator's own device set is touched.
#   python3 sim-notify-grant.py <VersionedSectionInfo.plist> <bundle id>
import plistlib
import sys

path, bundle = sys.argv[1], sys.argv[2]
with open(path, 'rb') as f:
    root = plistlib.load(f)
sections = root['sectionInfo']
model = next(k for k in ('com.apple.Home', 'com.apple.Passbook', 'com.apple.gamecenter') if k in sections)
arch = plistlib.loads(sections[model])
objs = arch['$objects']
info = objs[arch['$top']['root'].data]
objs[info['sectionID'].data] = bundle
objs[info['displayName'].data] = 'مسلم'
settings = objs[info['sectionInfoSettings'].data]
settings.update({
    'authorizationStatus': 2,  # UNAuthorizationStatusAuthorized
    'alertType': 1,  # banners
    'pushSettings': 63,  # badges, sounds, alerts, lock screen, the list, car play
    'showsInLockScreen': True,
    'showsInNotificationCenter': True,
    'lockScreenSetting': 2,
    'notificationCenterSetting': 2,
    'timeSensitiveSetting': 2,
})
# the icon variant names the app too
for o in objs:
    if isinstance(o, dict) and 'imageInfo' in o and isinstance(o['imageInfo'], plistlib.UID) and objs[o['imageInfo'].data] == model:
        objs[o['imageInfo'].data] = bundle
sections[bundle] = plistlib.dumps(arch, fmt=plistlib.FMT_BINARY)
with open(path, 'wb') as f:
    plistlib.dump(root, f, fmt=plistlib.FMT_BINARY)
print(f'{bundle}: notifications allowed (from {model})')
