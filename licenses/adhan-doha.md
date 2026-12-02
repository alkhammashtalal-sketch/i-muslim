# Adhan recordings (prayer-time alert and full adhan)

Used by the app «مسلم» (add-ons 0072-add21, 0072-add24): the alert clip `adhan-short` / `adhan-fajr-short` and each
prayer's full adhan `adhan-full-*`, served from our server (`web/public/sounds/`, listed in `manifest.json` with
their SHA-256).

Since 1.3.1 (add-on 0072-add245 §1.3) the alert clip is also carried inside the iPhone app, so the default adhan rings
with no connection on a fresh install: `web/ios/App/App/muslim-adhan-short-6dee51f16e84.caf` (469,148 bytes, byte for
byte the server's `adhan-short.caf`, SHA-256 `6dee51f1…dab14`) and, since add-on 0072-add275, the Fajr clip
`muslim-adhan-fajr-short-269013e1affc.caf` (537,114 bytes, byte for byte the repository's `adhan-fajr-short.caf`, SHA-256
`269013e1…b008e`): «الصلاة خير من النوم» twice, cut from the Fajr recording itself (117.70–140.45 s), nothing else. The Public Domain Mark places no condition on copying or redistribution.

Since 1.3.1 (add-on 0072-add251 §1.2) the full adhan of each of the five prayers is carried in the iPhone app too, as
the alarm's sound and the in-app full adhan, with no server and no connection: `muslim-adhan-alarm-fajr-77c4aff10043.caf`,
`muslim-adhan-alarm-dhuhr-11f37fde635e.caf`, `muslim-adhan-alarm-asr-ca4bea51e9c0.caf`,
`muslim-adhan-alarm-maghrib-283f42f1ebb3.caf` and `muslim-adhan-alarm-isha-73d5baa7d387.caf` (8,459,926 bytes in all, byte
for byte the server's `adhan-alarm-<prayer>.caf`). The other muezzins' recordings and the M4A full adhans stay on our
server, downloaded when chosen.

- **Source:** "Adhan Recordings from Doha, Qatar", Internet Archive
  https://archive.org/details/adhan.recordings.from.doha.qatar
- **Usage, as shown on the page:** Public Domain Mark 1.0
  http://creativecommons.org/publicdomain/mark/1.0/
- Recorded between 2013 and 2014 (the item's description). The muezzin is not named on the page.

## Changes made by us
- Trimmed to the words of the adhan only (the du'a, the announcer and the music after it removed).
- Level-matched (linear gain to about -16 LUFS); no limiter, compressor or noise reduction.
- Converted to CAF (IMA4) and OGG for the alert clip, and M4A (AAC) for the full adhans.
- The alert clip (19.85 s) is the opening of the Asr adhan, cut at the end of a phrase.
- The Fajr alert clip (23.78 s, add-on 0072-add267 §1; until then Fajr used the same opening) is one continuous stretch
  of the Fajr adhan, 117.41–141.19 s of `adhan-full-fajr.m4a`: «الصلاة خير من النوم» twice, in their place, cut in the
  pauses around them, nothing spliced or moved, no change of tempo or pitch; one linear gain to -16 LUFS; CAF (IMA4) for
  the iPhone and M4A (AAC) for Android (`scripts/adhan/fajr_clip.py`).
- The Fajr full adhan joins phrases 1–10 of the Asr file (the same recording and muezzin) with the Fajr file from
  «الصلاة خير من النوم» onward, to replace a 0.28 s dropout in the Fajr file.

The measurements and the transcripts of every phrase: relay/w1/0072-alerts/adhan/README.md (outside the repository).
