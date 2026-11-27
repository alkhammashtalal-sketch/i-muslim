# Story safe zones for the share cards (add-ons 0072-add162 §١, 0072-add163 §٤ الوضوح 2)

Used by `web/src/v2/cards/legible.ts` (`SAFE`), in card px on 1080 × 1920. Read 11 November 2026.

The 9:16 card is two shapes, each with its own app's bands kept clear of every text (the number, the heading, the app's
name, the source lines): «قصة إنستغرام» (`story`) and «سناب» (`snap`). The post (3:4) and the square have none.

## «قصة إنستغرام»: 250 px top, 340 px bottom, 6% each side (65 px) (add-on 0072-add258, Talal 27 November 2026)

- **Talal's decision (add-on 0072-add258 §1):** 14% / 35% / 6% are Meta's numbers for **Story ads**, where the ad's own
  profile icon and button sit over the card. A person's own story has only Instagram's bands: about 250 px at the top
  (the name, the close button) and the reply bar at the bottom; 340 px at the bottom leaves room for a sticker. With
  the ads' numbers the bottom third of every story card stood empty and the text sat high. The record below of what
  Meta publishes is kept as it was read.

### Before add258: 14% top, 35% bottom, 6% each side → 269, 672 and 65 px

- **What Meta publishes:** only the guidance for **ads** in Stories and Reels. Meta's ads guide, the Instagram Stories
  image ad, in its own words (read in Arabic, 11 November 2026): «احرص على ترك مساحة بنسبة 14% تقريبًا أعلى الأصل الخاص
  بك ونسبة 35% تقريبًا أسفله ونسبة 6% في كل جانب؛ بحيث تكون خالية من النصوص أو الشعارات أو عناصر التصميم الأساسية
  الأخرى لتجنُّب اقتصاص العناصر الأساسية أو تغطيتها بأيقونة الملف الشخصي أو زر الدعوة لاتخاذ إجراء.» The same page says
  these ads are shown «بين قصص Instagram Stories العادية».
  - https://www.facebook.com/business/ads-guide/update/image/instagram-story
  - https://www.facebook.com/business/ads-guide/update/video/instagram-story
  - https://www.facebook.com/business/help/980593475366490 («حول تراكبات النصوص والمنطقة الآمنة للإعلانات في القصص
    وريلز»: a page drawn by script; its text did not load outside a browser)
- **Ordinary (non-ad) stories:** Meta publishes **no number** for them. Neither the Instagram Help Center nor Meta's
  pages for creators give a safe area for an organic story; the figures found elsewhere (250 px top, 250–340 px
  bottom) are third-party guides, not Meta's, so they are not used.
- **So (add-on 0072-add163 §٤: «if Meta publishes no organic number, keep the ads one with a note»):** the ads numbers
  are kept for «قصة إنستغرام». They are the safer: the bottom band of an ordinary story holds its reply bar, its
  reactions and the «إرسال» button too, and a card made for a story is often reshared.

## «سناب»: 150 px top, 330 px bottom, 65 px each side

- **Snap's own numbers** (Snap Business Help Center, «Snap Ads best practices» for Single Image or Video ads, the
  1080 × 1920 Snap): the top 150 px and the bottom 330 px free of text, logos and key graphics; 150 px top and bottom
  for the frames of Dynamic ads.
  - https://businesshelp.snapchat.com/s/article/snap-ads-practices
  - https://businesshelp.snapchat.com/s/article/dynamic-single-image-frame
  - These pages are drawn by script: their text was read in a browser for stage one (add-on 0072-add162, the same
    numbers); on 11 November 2026 they did not load outside one. Snap's developer page for sharing an image to
    Snapchat (Creative Kit, https://developers.snap.com/snap-kit/creative-kit/overview) gives only «Suggested aspect
    ratio 9:16», no band.
- **Sides:** Snap gives none; Meta's 6% (65 px) is kept on both shapes.

## What changes with two shapes

- Before (stage one) the one story took the larger of the two on every side: 269 px top and 672 px bottom, so a story
  card for Snapchat lost 441 px of its height to Instagram's ads band.
- Now «سناب» has 1440 px of height for its text, against 1330 for «قصة إنستغرام» (979 before add-on 0072-add258).
- The tests check every text of every design, kind and size against its own shape's bands
  (`worker/test/cards-legible-0072-add162.test.ts`, `worker/test/cards-legible-sizes-0072-add163.test.ts`).
