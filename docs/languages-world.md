# لغات العالم في المصادر الثلاثة (add181 §1)

قُرئ 2026-11-19 من واجهات المصادر نفسها، لا من الذاكرة (`scripts/ingest/languages-world.mjs`، والأجوبة الخام في `data/raw/languages-world/2026-11-19/` خارج git):
- **QuranEnc:** `https://quranenc.com/api/v1/translations/list`، 76 ترجمة في 56 لغة.
- **HadeethEnc:** `https://hadeethenc.com/api/v1/languages`، 72 لغة (منها العربية).
- **IslamHouse:** دليل اللغات المعتمدة في README صفحتهم الرسمية (147 لغة)، وعدد المواد في كل لغة من `/main/sitecontent/<lang>/<lang>/json` (كتلة showall)؛ 141 لغة لها مواد.

**الدرجة** (add181 §2): أ = في QuranEnc وHadeethEnc معًا (51 لغة)، ب = QuranEnc وحده (5)، ج = ما سواهما (84، والعربية الأصل). و«في التطبيق» = من الـ32 اليوم.

**تنبيه:** قائمة QuranEnc الرسمية `/translations/list` لا تذكر كل مفتاح تخدمه واجهتهم: `malay_basumayyah` و`russian_rwwad` و`italian_rwwad` تخدمها `/translation/sura` وليست في القائمة (sources-terms، add158)، فالملايوية هنا «—» في QuranEnc وفي التطبيق ترجمتها من (أ). والعدد أعلاه ما تذكره القائمة وحدها. وعدد IslamHouse عدد مواد كتلة showall كما تعيده الواجهة لتلك اللغة.

| الرمز | العربية | English | QuranEnc: الترجمات | HadeethEnc | IslamHouse: المواد | الدرجة | في التطبيق |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `aa` | العفرية | Afar | 1 (afar_hamza) | — | 1,183 | ب | — |
| `af` | الأفريقانية | Afrikaans | — | — | 26 | ج | — |
| `ak` | الأكانية | Akan | 1 (asante_harun) | نعم | 316 | أ | — |
| `am` | الأمهرية | Amharic | 2 (amharic_zain، amharic_sadiq) | نعم | 1,565 | أ | نعم |
| `ar` | العربية | Arabic | — | نعم | 12,723 | الأصل | نعم |
| `as` | الآسامية | Assamese | 1 (assamese_rafeeq) | نعم | 131 | أ | — |
| `av` | الأوارية | Avar | — | — | 4 | ج | — |
| `ay` | الأيمرية | Aymara | — | — | 31 | ج | — |
| `az` | الأذرية | Azerbaijani | 1 (azeri_musayev) | نعم | 262 | أ | نعم |
| `bal` | البلوشية | Balochi | — | — | 63 | ج | — |
| `bas` | الباسا | Basaa | — | — | 3 | ج | — |
| `bem` | البيمبا | Bemba | — | — | 133,926 | ج | — |
| `ber` | الأمازيغية | Tamazight | — | — | 82 | ج | — |
| `bg` | البلغارية | Bulgarian | — | نعم | 42 | ج | — |
| `bm` | البامبارا | Bambara | — | نعم | 225 | ج | — |
| `bn` | البنغالية | Bengali | — | نعم | 1,746 | ج | نعم |
| `brh` | البراهوية | Brahui | — | — | 2 | ج | — |
| `bs` | البوسنوية | Bosnian | 2 (bosnian_rwwad، bosnian_mihanovich) | نعم | 4,332 | أ | نعم |
| `ce` | الشيشانية | Chechen | — | — | 54 | ج | — |
| `ceb` | البيسايا | Cebuano | 1 (bisayan_rwwad) | — | 12 | ب | — |
| `cja` | التشامية | Cham | — | — | 6 | ج | — |
| `crh` | القرمية (التتارية) | Crimean Tatar | — | — | 133,926 | ج | — |
| `cs` | التشيكية | Czech | — | نعم | 53 | ج | — |
| `da` | الدنماركية | Danish | — | نعم | 42 | ج | — |
| `dag` | الدغبانية | Dagbani | — | — | 6 | ج | — |
| `ddn` | الدندية | Dendi | — | — | 8 | ج | — |
| `de` | الألمانية | German | 2 (german_rwwad، german_bubenheim) | نعم | 760 | أ | نعم |
| `dje` | الزرمة | Zarma | — | — | 133,926 | ج | — |
| `dv` | الديفهية | Dhivehi | — | — | 40 | ج | — |
| `dyo` | الجولا | Jola | — | — | 27 | ج | — |
| `el` | اليونانية | Greek | — | نعم | 151 | ج | — |
| `en` | الإنجليزية | English | 3 (english_rwwad، english_saheeh، english_hilali_khan) | نعم | 3,501 | أ | نعم |
| `es` | الإسبانية | Spanish | 3 (spanish_garcia، spanish_montada_eu، spanish_montada_latin) | نعم | 1,506 | أ | نعم |
| `et` | الإستونية | Estonian | — | — | 20 | ج | — |
| `fa` | الفارسية | Persian | 1 (persian_ih) | نعم | 1,539 | أ | نعم |
| `ff` | الفولانية | Fula | 1 (fulani_rwwad) | نعم | 243 | أ | — |
| `fi` | الفنلندية | Finnish | — | — | 80 | ج | — |
| `fon` | الفون | Fon | — | — | 9 | ج | — |
| `fr` | الفرنسية | French | 2 (french_rashid، french_montada) | نعم | 2,057 | أ | نعم |
| `gu` | الغوجاراتية | Gujarati | 1 (gujarati_omari) | نعم | 83 | أ | — |
| `ha` | الهوسا | Hausa | 1 (hausa_gummi) | نعم | 1,156 | أ | نعم |
| `he` | العبرية | Hebrew | — | — | 172 | ج | — |
| `hi` | الهندية | Hindi | 1 (hindi_omari) | نعم | 625 | أ | نعم |
| `hr` | الكرواتية | Croatian | 1 (croatian_rwwad) | — | 12 | ب | — |
| `ht` | الكريولية (الهايتية) | Haitian Creole | — | — | 1 | ج | — |
| `hu` | المجرية | Hungarian | — | نعم | 217 | ج | — |
| `hy` | الأرمينية | Armenian | — | — | 160 | ج | — |
| `id` | الإندونيسية | Indonesian | 3 (indonesian_sabiq، indonesian_affairs، indonesian_complex) | نعم | 2,069 | أ | نعم |
| `ife` | الإيفي | Ife | — | — | 133,926 | ج | — |
| `ig` | الإيجبو | Igbo | — | — | 41 | ج | — |
| `ilp` | الفلبينية الإيرانونية | Iranun | — | — | 25 | ج | — |
| `inh` | الإنغوشية | Ingush | — | — | 1 | ج | — |
| `is` | الآيسلندية | Icelandic | — | — | 4 | ج | — |
| `it` | الإيطالية | Italian | — | نعم | 155 | ج | نعم |
| `ja` | اليابانية | Japanese | 1 (japanese_saeedsato) | نعم | 291 | أ | نعم |
| `ka` | الجورجية | Georgian | — | نعم | 94 | ج | — |
| `kbd` | الشركسية | Circassian | — | — | 126 | ج | — |
| `kdh` | التيم | Tem | — | — | 133,926 | ج | — |
| `ki` | الكيكويو | Kikuyu | — | — | 5 | ج | — |
| `kk` | الكازاخية | Kazakh | — | — | 406 | ج | — |
| `km` | الخميرية | Khmer | 2 (khmer_rwwad، khmer_cambodia) | نعم | 73 | أ | — |
| `kmr` | الكردية الكرمنجية | Kurmanji | — | نعم | 62 | ج | — |
| `kn` | الكنادية | Kannada | 1 (kannada_hamza) | نعم | 159 | أ | — |
| `ko` | الكورية | Korean | — | — | 172 | ج | — |
| `ks` | الكشميرية | Kashmiri | — | — | 3 | ج | — |
| `ku` | الكردية السورانية | Kurdish | 1 (kurdish_bamoki) | نعم | 1,704 | أ | نعم |
| `kum` | الغموقية | Kumyk | — | — | 6 | ج | — |
| `ky` | القرغيزية | Kyrgyz | 1 (kyrgyz_hakimov) | نعم | 107 | أ | — |
| `lg` | اللوغندية | Luganda | — | — | 476 | ج | — |
| `ln` | اللينغالية | Lingala | 1 (lingala_zakaria) | نعم | 22 | أ | — |
| `lo` | اللاوية | Lao | — | — | 56 | ج | — |
| `lt` | الليتوانية | Lithuanian | 1 (lithuanian_rwwad) | نعم | 38 | أ | — |
| `luy` | اللوهيا | Luhya | — | — | 1 | ج | — |
| `lv` | اللاتفية | Latvian | — | — | 5 | ج | — |
| `mdh` | الفلبينية المقندناوية | Maguindanaon | 1 (maguindanao_rwwad) | — | 78 | ب | — |
| `men` | المندية | Mende | — | — | 7 | ج | — |
| `mfe` | الكريولية | Mauritian Creole | — | — | 50 | ج | — |
| `mg` | الملغاشية | Malagasy | — | نعم | 51 | ج | — |
| `mk` | المقدونية | Macedonian | 1 (macedonian_group) | نعم | 37 | أ | — |
| `ml` | المليالم | Malayalam | 1 (malayalam_kunhi) | نعم | 870 | أ | نعم |
| `mn` | المنغولية | Mangolian | — | — | 5 | ج | — |
| `mnk` | المندنكية | Mandinka | — | — | 191 | ج | — |
| `mos` | المورية | Moore | 1 (moore_rwwad) | نعم | 127 | أ | — |
| `mr` | الماراثية | Marathi | — | نعم | 20 | ج | — |
| `ms` | الملايوية | Malay | — | نعم | 68 | ج | نعم |
| `my` | البورمية | Burmese | — | نعم | 25 | ج | — |
| `ne` | النيبالية | Nepali | — | نعم | 272 | ج | — |
| `nl` | الهولندية | Dutch | 1 (dutch_center) | نعم | 513 | أ | — |
| `no` | النرويجية | Norwegian | — | — | 54 | ج | — |
| `nqo` | الأنكو | N'Ko | 1 (ankobambara_dayyan) | — | 10 | ب | — |
| `ny` | الشيشوا | Chewa | — | — | 20 | ج | — |
| `om` | الأورومية | Oromo | 2 (oromo_rwwad، oromo_ababor) | نعم | 1,002 | أ | — |
| `or` | الأوريا | Odia | — | — | 3 | ج | — |
| `pa` | البنجابية | Punjabi | 1 (punjabi_arif) | نعم | 15 | أ | — |
| `pl` | البولندية | Polish | — | — | 60 | ج | — |
| `prs` | الدرية | Dari | — | نعم | 49 | ج | — |
| `ps` | البشتوية | Pashto | 1 (pashto_rwwad) | نعم | 405 | أ | نعم |
| `pt` | البرتغالية | Portuguese | 1 (portuguese_nasr) | نعم | 706 | أ | نعم |
| `qu` | الكتشوا | Quechuan | — | — | 27 | ج | — |
| `rhg` | الروهنجية | Rohingya | — | — | 814 | ج | — |
| `rn` | الكيروندية | Kirundi | 1 (ikirundi_gehiti) | نعم | 32 | أ | — |
| `ro` | الرومانية | Romanian | 1 (romanian_project) | نعم | 269 | أ | — |
| `ru` | الروسية | Russian | — | نعم | 1,324 | ج | نعم |
| `rw` | الكينيارواندية | Kinyarwanda | 1 (kinyarwanda_assoc) | نعم | 123 | أ | — |
| `sat` | السنتالية | Santali | — | — | 133,926 | ج | — |
| `sd` | السندية | Sindhi | — | — | 13 | ج | — |
| `sg` | السانغوية | Sango | — | — | 43 | ج | — |
| `si` | السنهالية | Sinhala | 1 (sinhalese_mahir) | نعم | 429 | أ | — |
| `sk` | السلوفاكية | Slovak | — | — | 16 | ج | — |
| `sl` | السلوفينية | Slovenian | — | — | 24 | ج | — |
| `sn` | الشونا | Shona | — | — | 25 | ج | — |
| `snk` | السوننكية | Soninke | — | — | 330 | ج | — |
| `so` | الصومالية | Somali | 1 (somali_yacob) | نعم | 710 | أ | نعم |
| `sq` | الألبانية | Albanian | 2 (albanian_rwwad، albanian_nahi) | نعم | 691 | أ | — |
| `sr` | الصربية | Serbian | 1 (serbian_rwwad) | نعم | 491 | أ | — |
| `st` | السوتية | Sotho | — | — | 23 | ج | — |
| `sv` | السويدية | Swedish | 1 (swedish_rwwad) | نعم | 89 | أ | — |
| `sw` | السواحلية | Swahili | 2 (swahili_rwwad، swahili_barawani) | نعم | 1,661 | أ | نعم |
| `swb` | القمرية | Comorian | — | — | 4 | ج | — |
| `ta` | التاميلية | Tamil | 3 (tamil_omar_brief، tamil_omar، tamil_baqavi) | نعم | 761 | أ | نعم |
| `te` | التلغو | Telugu | 1 (telugu_muhammad) | نعم | 418 | أ | — |
| `tg` | الطاجيكية | Tajik | 1 (tajik_arifi) | نعم | 1,082 | أ | — |
| `th` | التايلندية | Thai | 1 (thai_rwwad) | نعم | 1,509 | أ | نعم |
| `ti` | التجرينية | Tigrinya | — | — | 1,028 | ج | — |
| `tk` | التركمانية | Turkmen | — | — | 58 | ج | — |
| `tl` | الفلبينية التاجالوجية | Tagalog | 1 (tagalog_rwwad) | نعم | 977 | أ | نعم |
| `tmh` | الطارقية | Tuareg | — | — | 38 | ج | — |
| `tr` | التركية | Turkish | 3 (turkish_rwwad، turkish_shaban، turkish_shahin) | نعم | 1,210 | أ | نعم |
| `tt` | التتارية | Tatar | — | — | 68 | ج | — |
| `ug` | الأيغورية | Uyghur | 1 (uyghur_saleh) | نعم | 801 | أ | — |
| `uk` | الأوكرانية | Ukrainian | — | نعم | 240 | ج | — |
| `ur` | الأردية | Urdu | 1 (urdu_junagarhi) | نعم | 3,009 | أ | نعم |
| `uz` | الأوزبكية | Uzbek | 2 (uzbek_rwwad، uzbek_mansour) | نعم | 1,557 | أ | نعم |
| `uzb` | الأوزبكية (اللاتينية) | Uzbek | — | — | 133,926 | ج | — |
| `vi` | الفيتنامية | Vietnamese | 1 (vietnamese_rwwad) | نعم | 772 | أ | نعم |
| `wo` | الولوفية | Wolof | — | نعم | 294 | ج | — |
| `xh` | الخوسية | Xhosa | — | — | 6 | ج | — |
| `yao` | الياؤو | Yao | — | نعم | 4 | ج | — |
| `yo` | اليوربا | Yoruba | 1 (yoruba_mikail) | نعم | 557 | أ | نعم |
| `zh` | الصينية | Chinese | 2 (chinese_suliman، chinese_makin) | نعم | 3,219 | أ | نعم |
| `zu` | الزولوية | Zulu | — | — | 21 | ج | — |
