# Roadmap (add-ons 0072-add26 and 0072-add34)

Talal, 25 October 15:00: «أبغاها كلها في الإصدار هذا… اللي بعده إذا جات إبداعات غير اللي فكرنا فيها وقررناها».
So everything planned here moves into 1.1 (add-on 0072-add34 §ب11), except what needs a payment or a new account.
Each item keeps the project's rules:
- the constant sources (CLAUDE.md §2);
- an independent review of every new religious text before it is enabled;
- the first-screen lock (CLAUDE.md §8).

## In 1.1
- **From the old 1.1.1:**
  - the user's data kept by the phone's own storage, migrated once from the WebView (0072-add25), and an iCloud copy without sign-in (0072-add34 §ب2);
  - the full adhan of each prayer inside the app;
  - the app's link and QR code on the share images;
  - asking for a rating at the right moment.
- **From the old 1.2, Ramadan:**
  - the month's timetable with Fajr as the end of suhur and Ibn Baz's text under it, plus the length of the fast;
  - the iftar and suhur countdown on the lock screen;
  - the Ramadan page from 1 Sha'ban.
  - The fasting adhkar as approved (add-on 0072-add38 §1).
- **Also new in 1.1:**
  - cards for sharing;
  - the app icon «المورّقة» and its alternatives;
  - quick actions and Siri;
  - optional reminders;
  - accessibility and its store labels;
  - checked prayer-time accuracy;
  - Time Sensitive prayer alerts;
  - the Fajr alarm (iOS 26);
  - the next-prayer countdown;
  - In-App Events drafts.

## Not in 1.1
- **Moved to the next release (add-ons 0072-add45 §1 and 0072-add46):**
  - The Umrah and Hajj lessons, built on Ibn Baz's fatwas in HTML on binbaz.org.sa, with hadiths from HadeethEnc (add-on 0072-add38 §3). The evidence so far is in relay/w1/0072-review-queue/umrah-batch-1-evidence/.
  - The taraweeh, qiyam and witr lesson (the prayers' batch 2), on its approved plan (relay/w1/0072-review-queue/taraweeh-plan.html).
  - The Apple Watch app: branch watch-0072 kept unmerged, and its two bundle identifiers already registered.
- Spoken announcements by a machine voice (a paid service, declined: 0072-add24 §2).
- Starting the next-prayer countdown by push, if it needs an APNs key (an account step for Talal).

## After iOS and Android are sent (add-on 0072-add40 §3)
- The site brought up to the latest release, with the two download buttons on its welcome page.
- The stable link /get sends Android to Google Play and computers to a page with both buttons. It needs a domain of our own first, because shared content never carries workers.dev (DECISIONS.md).

## In 1.2
Talal, 31 October 23:09: «خلاص أجّلها للإصدار القادم». The 1.1 scope is closed (add-on 0072-add57 §2).
- **What the «دلائل AI» demo has and we lack (add-on 0072-add56, moved whole by 0072-add57 §1).** The idea and its ease only, not its design, texts or numbers:
  - Source search: a literal FTS5 search in D1 over our constant texts only (Quran, the tafsirs, hadith with its grade, fatwas, the four books). It uses Arabic normalisation for the index and the query, shows the original text with its diacritics, and calls no model. Its screen has one field with examples, folded options (exact phrase, type, source), results grouped by source with the match highlighted, the reference, «النص كاملًا» and copy.
  - Six suggested questions in the empty «اسأل», from the reviewed common questions in the ten languages' tables.
  - A progress line while answering, «يبحث في المصادر…» then «بُحث في N مصادر», where N comes from the real retrieval, keeping the hidden-queue rule.
  - Every citation in an answer opens its passage highlighted in context, with the full page, ayah and tafsir, or hadith and its grade, and the original link (from `passage.ts`).
  - Conversation history on the device and in iCloud KVS, never sent to us. The privacy label stays «no data collected». The Play data-safety form is reviewed after it (In-app search history).
  - «اربط مسلم بمساعدك الذكي»: a read-only MCP server at `/mcp` (Streamable HTTP, `createMcpHandler`) with `search_sources`, `get_ayah`, `get_hadith` and `get_fatwa`. It has no model, a request limit, and a page with steps taken from each platform's current documentation.
  - «سريع» and «محقق» modes: awaiting Talal's decision.
  - Not taken: marketing numbers; we state no figure about us without a measurement.
- **Full accessibility (Talal's approval, 31 October 22:57; add-on 0072-add57 §1).** The goal is all of Apple's accessibility labels except «Dark Interface», tested with users of each group. It covers:
  - VoiceOver and TalkBack complete;
  - the recorded recitation, never a machine reading of the Quran;
  - the qibla by vibration and sound;
  - voice control, and a written text for every sound;
  - Saudi Sign Language for the prayer and wudu lessons, by a certified interpreter;
  - a simplified mode;
  - the prayer and purification of the sick from the fatwas of Ibn Baz and the Permanent Committee, reviewed by the coordinator.
- **No dark mode, ever** (Talal, 1 November 08:41: «وضع الداكن ألغيه، لا نسويه أبدًا»; add-on 0072-add60 §0). Apple's «Dark Interface» label is never declared.
- **Deferred by Talal, 1 November 12:31 (add-on 0072-add62 §5; the requests ledger, relay/w1/0072-requests-ledger.md):**
  - the rest of the names' content (14 of 96 now; server batches in the card's day order);
  - prayers batch 3: Friday, the two Eids, the funeral, the eclipse, rain, istikhara, the traveller, making up a prayer;
  - «100% بدون إنترنت… زي الحرم»: the whole Mushaf, the adhkar and offline search to 15 of 20;
  - interface languages beyond the ten;
  - gentle calendar alerts, which need full calendar access;
  - one adhkar page instead of two (with «أذكار المواقف»);
  - testing AlarmKit's upper limit of alarms on a real phone (14 days stays meanwhile);
  - the QR code to a fixed `/get` on our own domain (the App Store link stays meanwhile).
- **Translations outside QuranEnc's official list** (Russian, Italian, Korean, Zulu, Shona, seen on its home page): asked for when they enter the list (add-on 0072-add62 §2).
- **Planned for 1.2 by Talal, 1 November 14:06 (add-on 0072-add68; nothing of it in 1.1):**
  - «اسأل» from outside the app: a widget for the home and lock screens, a Control Center and Action button control, and «يا Siri، اسأل مسلم» answering with its references without opening the app; Siri reads the summary alone, and the ayat are shown written;
  - the monthly prayer-times table, with sharing;
  - an alert 15 or 30 minutes before the prayer, the user's choice, in neutral words with no preaching or fear;
  - prayer tracking: «صليت» for each prayer, a log of days and a rate, on the device and in iCloud only, shown quietly with no games, fire or garden;
  - the live broadcast of the two Holy Mosques and the Holy Quran radio, from the official Saudi channels under their licence or public links;
  - lock-screen buttons for the mosque and the qibla;
  - WhatsApp stickers from the cards;
  - the prayer lesson redesigned «الهدف أولًا، والتفاصيل بزر»: each step shows its name, the model, what is said in Arabic with its pronunciation and translation, progress dots, play and speed; all the evidence and details stay under an «ℹ︎» button, nothing removed; the model unchanged, cap included;
  - locking apps until the prayer (Screen Time API, FamilyControls), which needs Apple's «Family Controls (Distribution)» entitlement, requested by Talal (relay/w1/0072-store/family-controls-request.md).
  - Not done: reminding friends (it needs accounts, against «no sign-in»), and preaching in alerts.
- **Ayat al-Kursi in the morning and evening adhkar** under a «في المسألة خلاف» box, after Ubayy ibn Ka'b's hadith is fetched with its takhrij and al-Bukhari's hadith on reciting it at sleep (add-on 0072-add77 §2). Off in 1.1: dorar.net and sunnah.com answered 403, and Ibn Baz's pages give it after each prayer and at sleep only. The UI is built on branch `kursi-0072` (`4c3e8c8`, data `pending`). The encyclopedia has no «إذا أويت إلى فراشك فاقرأ آية الكرسي» (searched 1 November); it has 10950 (after each prayer, al-Nasa'i al-Kubra, sahih) and 5879 (the mu'awwidhat at sleep, al-Bukhari).
- **Urdu AM/PM** in Latin letters inside the Urdu screen (add-on 0072-add58 §3).

- **«النوم على السنة»: sleep and waking alarms by the prayer times** (Talal's idea, add-on 0072-add84; not in 1.1). The user sets the hours of sleep (default 7) and when to wake: at the adhan, a chosen time before Fajr, or in the last third for qiyam. From the device's times: a suggested bedtime after Isha, and a nap around Dhuhr for what a short summer night lacks. A real alarm: AlarmKit on iOS (already used for the Fajr alarm), `AlarmManager.setAlarmClock` on Android after checking Play's exact-alarm policy. A gentle note if sleep is set between Maghrib and Isha; at bedtime, the witr reminder and the sleep adhkar. Evidence from HadeethEnc (approved): 6365 (disliking sleep before Isha, agreed upon), 4538 (witr before sleep, agreed upon), 65911 (the sleep dhikr, agreed upon), 6967 and 65888 (the Prophet's ﷺ nap, agreed upon), 5941 (blessing in the early morning, sahih). Never «من نام بعد العصر فاختلس عقله» (al-Albani: weak, al-Silsila al-Da'ifa 39); not «قيلوا فإن الشياطين لا تقيل» until its grade is checked on dorar; no medical claims, the hours are the user's. To weigh in 1.2 alongside: the Duha prayer's time and reminder (4538), the times when prayer is forbidden on the times page, the last third of the night daily, the suhoor alarm in Ramadan, the last hour of Friday.
- **Checking 5490's evening wording on dorar.net** (add-on 0072-add78 §1): the box takes at-Tirmidhi 3391's wording from sunnah.com in 1.1 (add-on 0072-add79 §1).

- **More card designs in Islamic art** (Talal 00:08, add-on 0072-add90 §1; proposals first, add-on 0072-add91): tashjir (gilded floral), tadhhib (illuminated Mushaf borders), geometric girih, Andalusian zellige, Iznik tile, a square-Kufic frame. No miniatures with people (§8; only their gilded borders). Sources: public-domain works from open museum collections (The Met Open Access, CC0) or an artist's written licence, each licence checked and its link kept; no generated images. A proposals board for the coordinator and Talal first; only what they approve is built.
- **A real progress bar while a card is made** (Talal 00:08, add-on 0072-add90 §2): the UI keeps moving and can go back; the percentage from the real stages (font, background, drawing, export), each weighed by a measurement on a phone; drawing off the main thread (`OffscreenCanvas` in a Web Worker, in WKWebView since iOS 16.4, checked in code) or split between frames; a «إلغاء» button; time to make and longest UI freeze measured before and after.
- **Friday's evidence** (add-ons 0072-add80 §1, 0072-add87): Abu Dawud 1047 from sunnah.com (the coordinator copies its text); al-Kahf by a dorar.net link alone if CLAUDE.md §2 allows it, else the mention of al-Kahf leaves the line until an approved source has it. In 1.1 the Friday line stands alone.

## After 1.4.0

- **Android: more than 64 pending notifications.** 1.4.0 keeps iOS's limit of 64 on both systems (`web/src/native/bells.ts`, `IOS_PENDING_LIMIT`). Android itself allows 500 alarms an app, so its reminders could be laid out for more days ahead. Put off with the coordinator's agreement (25 December 2026), for two reasons: 128 of them, with the adhan's own alarms, the goals' and the suhoor's, may pass the system's 500 after a time-zone change, when old and new stand together; and it touches four files the release gate calls sensitive (`device.ts`, `notify.ts`, `calendar-plan.ts`, `suhoor.ts`), each owing the 72-hour clock and 48 hours on a real phone, two weeks before the freeze.
- **Umm al-Qura or Qatar chosen by hand in the far north.** Both set Isha at a fixed gap after Maghrib (90 minutes, and two hours in Ramadan for Umm al-Qura), so on summer nights at the latitude of Oslo or Helsinki the next Fajr may come before that Isha. The app never chooses them there by itself; only a person who picks one by hand meets it. Put off with the coordinator's agreement (25 December 2026), and the rule for it belongs to the religious reviewer (`docs/SHARIA_REVIEW_QUEUE.md` item 7).
- **Quran ID (حساب Quran Foundation)** اختياريًا للعلامات وآخر موضع، ثم التقدم لدليل تطبيقات Quran.com. يحتاج موافقة طلال، ويغيّر سياسة الخصوصية (اليوم: لا حسابات) وإجابات App Privacy. المرجع: https://api-docs.quran.foundation/docs/connected-apps/

## After 1.1
Only new ideas that have not been planned or decided yet.
