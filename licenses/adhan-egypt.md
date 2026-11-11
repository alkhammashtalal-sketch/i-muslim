# Adhan recording from Egypt (the full adhan and its opening)

Used by the app «مسلم» (add-on 0072-add163 §٣.4, «اختيار المنسّق بتفويض طلال»): `adhan-full--egypt`,
`adhan-short--egypt` and `adhan-alarm--egypt` in `web/public/sounds/`, listed in `manifest.json` with their SHA-256,
served from our server and never bundled in the app. In the app the muezzin is named by place, «مصر»; the name below
is shown on «عن التطبيق» only.

- **Source:** "Adhan From Egypt Abdulnasser Harak", Internet Archive
  https://archive.org/details/adhan-from-egypt-abdulnasser-harak
  (the file `Adhan from Egypt Abdulnasser Harak.mp3`, SHA-1 371e5585e71154ade973523ade85f95f5eb09f2b as the item's
  metadata lists it, downloaded 11 November 2026).
- **Usage, as shown on the page:** Public Domain Mark 1.0
  https://creativecommons.org/publicdomain/mark/1.0/ (the item's `licenseurl`). The mark was placed by the uploader.
- **Wording:** checked by Whisper (large-v3-turbo, locally) against Bilal's adhan: the fifteen phrases in their order and
  counts, nothing added; not a Fajr adhan, so it rings Dhuhr, Asr, Maghrib and Isha only.

## Changes made by us
- Trimmed to the words of the adhan (1.3 s to 215.95 s of the original).
- Level-matched to the Doha recordings by one linear gain (+5.37 dB); no limiter, compressor or noise reduction.
- A 50 ms fade in and a 1 s fade out.
- Converted to M4A (AAC 128 kb/s) for the full adhan, CAF (IMA4) for the iPhone's alert clip and alarm, M4A for
  Android's alert clip.
- The alert clip (14.4 s) is the opening's first breath, «الله أكبر الله أكبر»: the four take 32 s here, over Apple's
  30-second limit for a notification sound.
