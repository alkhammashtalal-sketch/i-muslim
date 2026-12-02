// The texts of «لكل صلاة صوتها» (add-ons 0072-add161 §١, 0072-add163 §٣; adhan-prefs.ts), in the ten languages beside
// Arabic; the later languages from their packs (web/src/i18n/packs/<code>.json), machine translation like the rest of the
// interface. No sacred text here: the adhan is a recording, never written or spoken by the app; the spoken reminder
// only says which prayer's time has come.
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'
import { PUSH_TEXT } from '../daily/notify-text'

export type AdhanText = {
  section: string
  intro: string
  modes: { system: string; full: string; short: string; calm: string; spoken: string; vibrate: string; silent: string }
  /** «مطلع أذان الفجر»: the short choice in Fajr's own row, whose clip carries «الصلاة خير من النوم» twice (add-on
   *  0072-add267 §1, Talal 1 Dec 03:03). Composed of the language's «مطلع الأذان» and «أذان الفجر» strings. */
  fajrShort: string
  muezzin: string
  /** The muezzins by their place (CLAUDE.md §14: no person's name in the interface). */
  places: { doha: string; egypt: string }
  /** The Two Holy Mosques under a muezzin's name (decision 425): «المسجد النبوي» as the cards name it (CARDS.madinah),
   *  «المسجد الحرام» as each language's human Quran translation writes it at 2:144. */
  mosques: { makkah: string; madinah: string }
  preview: string
  stopPreview: string
  previewFailed: string
  volume: string
  volumeHint: string
  /** Under «الأذان كاملًا»: iOS 26 (an AlarmKit alarm), before it or not allowed (the fallback), Android. */
  fullAlarm: string
  fullFallback: string
  fullAndroid: string
  vibrateIos: string
  spokenHint: string
  voice: string
  voiceDefault: string
  voiceEnhanced: string
  voiceMale: string
  voiceFemale: string
  noVoice: string
  /** Android's exact alarm (SCHEDULE_EXACT_ALARM, granted by the user in the system's settings): the explanation. */
  exactTitle: string
  exactWhy: string
  exactOpen: string
  exactLater: string
  /** AlarmKit refused (iOS) or the exact alarm not granted (Android): what plays instead. */
  alarmDenied: string
  iqama: string
  iqamaWhen: string
  iqamaBody: string
  /** The full adhan's notification on Android: its title «{p}» and the stop button. */
  playing: string
  stop: string
  /** Android's per-prayer channel name: «{p}» the prayer, «{s}» the sound. */
  channel: string
  /** «عن التطبيق»: the recordings, one line each after it. */
  sources: string
  /** «عن التطبيق»: the Two Holy Mosques' muezzins (decision 425), not under an open licence: used with permission. */
  sourcesPermission: string
}

const AR: AdhanText = {
  section: 'لكل صلاة صوتها',
  intro: 'اختر ما يُسمع عند دخول وقت كل صلاة، ومن أي تسجيل.',
  modes: { system: 'صوت النظام', full: 'الأذان كاملًا', short: 'مطلع الأذان', calm: 'نغمة هادئة', spoken: 'تذكير بالصوت', vibrate: 'اهتزاز فقط', silent: 'صامت' },
  fajrShort: 'مطلع أذان الفجر',
  muezzin: 'الأذان من',
  places: { doha: 'الدوحة', egypt: 'مصر' },
  mosques: { makkah: 'المسجد الحرام', madinah: 'المسجد النبوي' },
  preview: 'استمع',
  stopPreview: 'أوقف',
  previewFailed: 'لم يبدأ الصوت الآن، حاول بعد قليل',
  volume: 'مستوى صوت الأذان',
  volumeHint: 'للأذان داخل التطبيق والاستماع هنا، وللأذان الكامل في أندرويد. صوت التنبيه في الآيفون يتبع مستوى صوت الجهاز.',
  fullAlarm: 'يُسمع الأذان كاملًا بمنبّه من النظام، ولو كان الجوال صامتًا، وعليه زر إيقاف.',
  fullFallback: 'يُسمع مطلع الأذان في التنبيه، والأذان كاملًا داخل التطبيق.',
  fullAndroid: 'يُسمع الأذان كاملًا، وفي تنبيهه زر «إيقاف».',
  vibrateIos: 'يهتز الآيفون إذا كان الاهتزاز مفعّلًا في إعدادات الأصوات والحس اللمسي.',
  spokenHint: 'يُصنع الصوت على جهازك مرة واحدة بصوت من أصواته، ولا يُرسل شيء.',
  voice: 'الصوت',
  voiceDefault: 'الصوت الافتراضي',
  voiceEnhanced: 'محسّن',
  voiceMale: 'رجل',
  voiceFemale: 'امرأة',
  noVoice: 'لا صوت لهذه اللغة في الجهاز، فيصل التنبيه بنصه مع نغمة هادئة.',
  exactTitle: 'المنبّهات والتذكيرات',
  exactWhy: 'ليبدأ الأذان في وقته تمامًا، يحتاج أندرويد إذنك بـ«المنبّهات والتذكيرات». لا نستعمله إلا لأوقات الصلوات التي اخترت لها الأذان كاملًا، وتستطيع سحبه متى شئت.',
  exactOpen: 'افتح الإعداد',
  exactLater: 'ليس الآن',
  alarmDenied: 'لم يُسمح بالمنبّه في إعدادات الجهاز، فيُسمع مطلع الأذان في التنبيه.',
  iqama: 'تذكير الإقامة',
  iqamaWhen: 'بعد الأذان {min}',
  iqamaBody: 'حان وقت إقامة صلاة {p}',
  playing: 'أذان {p}',
  stop: 'إيقاف',
  channel: '{p}: {s}',
  sources: 'تسجيلات الأذان، وكلها منشورة برخصة مفتوحة كما في صفحاتها:',
  sourcesPermission: 'وتسجيلات مؤذني الحرمين الشريفين، تُستعمل بإذن:',
}

const EN: AdhanText = {
  section: 'A sound for each prayer',
  intro: 'Choose what you hear when each prayer time begins, and from which recording.',
  modes: { system: 'System sound', full: 'Full adhan', short: 'Opening of the adhan', calm: 'Calm tone', spoken: 'Spoken reminder', vibrate: 'Vibrate only', silent: 'Silent' },
  fajrShort: 'Opening of the Fajr adhan',
  muezzin: 'Adhan from',
  places: { doha: 'Doha', egypt: 'Egypt' },
  mosques: { makkah: 'Al-Masjid al-Haram', madinah: 'The Prophet\'s Mosque' },
  preview: 'Listen',
  stopPreview: 'Stop',
  previewFailed: 'The sound did not start just now; please try again shortly',
  volume: 'Adhan volume',
  volumeHint: 'For the adhan inside the app and listening here, and for the full adhan on Android. On iPhone the alert sound follows the device volume.',
  fullAlarm: 'The full adhan plays as a system alarm, even when the phone is on silent, with a Stop button.',
  fullFallback: 'The opening of the adhan plays in the alert, and the full adhan inside the app.',
  fullAndroid: 'The full adhan plays, with a Stop button in its notification.',
  vibrateIos: 'The iPhone vibrates if vibration is on in Sounds & Haptics settings.',
  spokenHint: 'The sound is made once on your device with one of its voices; nothing is sent.',
  voice: 'Voice',
  voiceDefault: 'Default voice',
  voiceEnhanced: 'Enhanced',
  voiceMale: 'Male',
  voiceFemale: 'Female',
  noVoice: 'This device has no voice for this language, so the alert comes with its text and a calm tone.',
  exactTitle: 'Alarms & reminders',
  exactWhy: 'For the adhan to start exactly on time, Android needs your permission for “Alarms & reminders”. We use it only for the prayers you chose the full adhan for, and you can withdraw it at any time.',
  exactOpen: 'Open the setting',
  exactLater: 'Not now',
  alarmDenied: 'Alarms are not allowed in the device settings, so the opening of the adhan plays in the alert.',
  iqama: 'Iqama reminder',
  iqamaWhen: '{n} minutes after the adhan',
  iqamaBody: 'It is time for the iqama of {p} prayer',
  playing: '{p} adhan',
  stop: 'Stop',
  channel: '{p}: {s}',
  sources: 'The adhan recordings, all published under an open licence as shown on their pages:',
  sourcesPermission: 'The recordings of the muezzins of the Two Holy Mosques, used with permission:',
}

const ADHAN_TEXT_BASE: Record<BaseLang, AdhanText> = {
  ar: AR,
  en: EN,
  ur: {
    section: 'ہر نماز کی اپنی آواز',
    intro: 'ہر نماز کا وقت داخل ہونے پر کیا سنائی دے اور کس ریکارڈنگ سے، یہ منتخب کریں۔',
    modes: { system: 'سسٹم کی آواز', full: 'مکمل اذان', short: 'اذان کا آغاز', calm: 'پرسکون دھن', spoken: 'آواز میں یاد دہانی', vibrate: 'صرف ارتعاش', silent: 'خاموش' },
    fajrShort: 'فجر کی اذان کا آغاز',
    muezzin: 'اذان کہاں سے',
    places: { doha: 'دوحہ', egypt: 'مصر' },
    mosques: { makkah: 'مسجد حرام', madinah: 'مسجدِ نبوی' },
    preview: 'سنیں',
    stopPreview: 'روکیں',
    previewFailed: 'آواز ابھی شروع نہیں ہوئی، تھوڑی دیر بعد کوشش کریں',
    volume: 'اذان کی آواز کی سطح',
    volumeHint: 'ایپ کے اندر اذان اور یہاں سننے کے لیے، اور اینڈرائیڈ پر مکمل اذان کے لیے۔ آئی فون پر اطلاع کی آواز آلے کی آواز کے مطابق ہوتی ہے۔',
    fullAlarm: 'مکمل اذان نظام کے الارم سے سنائی دیتی ہے، فون خاموش ہو تب بھی، اور اس پر روکنے کا بٹن ہوتا ہے۔',
    fullFallback: 'اطلاع میں اذان کا آغاز سنائی دیتا ہے، اور مکمل اذان ایپ کے اندر۔',
    fullAndroid: 'مکمل اذان سنائی دیتی ہے، اور اس کی اطلاع میں «روکیں» کا بٹن ہوتا ہے۔',
    vibrateIos: 'اگر آوازیں اور ہیپٹکس کی ترتیبات میں ارتعاش آن ہو تو آئی فون ارتعاش کرتا ہے۔',
    spokenHint: 'آواز آپ کے آلے پر اس کی کسی آواز سے ایک بار بنتی ہے، کچھ بھیجا نہیں جاتا۔',
    voice: 'آواز',
    voiceDefault: 'طے شدہ آواز',
    voiceEnhanced: 'بہتر',
    voiceMale: 'مرد',
    voiceFemale: 'عورت',
    noVoice: 'اس آلے میں اس زبان کی کوئی آواز نہیں، اس لیے اطلاع اپنے متن اور پرسکون دھن کے ساتھ آتی ہے۔',
    exactTitle: 'الارم اور یاد دہانیاں',
    exactWhy: 'اذان ٹھیک وقت پر شروع ہو، اس کے لیے اینڈرائیڈ کو «الارم اور یاد دہانیاں» کی آپ کی اجازت چاہیے۔ ہم اسے صرف انہی نمازوں کے لیے استعمال کرتے ہیں جن کے لیے آپ نے مکمل اذان چنی، اور آپ جب چاہیں اسے واپس لے سکتے ہیں۔',
    exactOpen: 'ترتیب کھولیں',
    exactLater: 'ابھی نہیں',
    alarmDenied: 'آلے کی ترتیبات میں الارم کی اجازت نہیں، اس لیے اطلاع میں اذان کا آغاز سنائی دیتا ہے۔',
    iqama: 'اقامت کی یاد دہانی',
    iqamaWhen: 'اذان کے {n} منٹ بعد',
    iqamaBody: '{p} کی نماز کی اقامت کا وقت ہو گیا',
    playing: '{p} کی اذان',
    stop: 'روکیں',
    channel: '{p}: {s}',
    sources: 'اذان کی ریکارڈنگز، سب کھلے لائسنس کے تحت شائع شدہ جیسا کہ ان کے صفحات پر ہے:',
    sourcesPermission: 'حرمین شریفین کے مؤذنین کی ریکارڈنگز، اجازت سے استعمال شدہ:',
  },
  id: {
    section: 'Suara untuk setiap salat',
    intro: 'Pilih apa yang terdengar saat masuk waktu setiap salat, dan dari rekaman mana.',
    modes: { system: 'Suara sistem', full: 'Azan lengkap', short: 'Awal azan', calm: 'Nada tenang', spoken: 'Pengingat suara', vibrate: 'Getar saja', silent: 'Senyap' },
    fajrShort: 'Awal azan Subuh',
    muezzin: 'Azan dari',
    places: { doha: 'Doha', egypt: 'Mesir' },
    mosques: { makkah: 'Masjidilharam', madinah: 'Masjid Nabawi' },
    preview: 'Dengarkan',
    stopPreview: 'Hentikan',
    previewFailed: 'Suara belum dimulai; coba lagi sebentar lagi',
    volume: 'Volume azan',
    volumeHint: 'Untuk azan di dalam aplikasi dan mendengarkan di sini, serta azan lengkap di Android. Di iPhone, suara pemberitahuan mengikuti volume perangkat.',
    fullAlarm: 'Azan lengkap diputar sebagai alarm sistem, bahkan saat ponsel dalam mode senyap, dengan tombol Hentikan.',
    fullFallback: 'Awal azan diputar dalam pemberitahuan, dan azan lengkap di dalam aplikasi.',
    fullAndroid: 'Azan lengkap diputar, dengan tombol «Hentikan» di pemberitahuannya.',
    vibrateIos: 'iPhone bergetar jika getaran aktif di pengaturan Suara & Haptik.',
    spokenHint: 'Suara dibuat sekali di perangkat Anda dengan salah satu suaranya; tidak ada yang dikirim.',
    voice: 'Suara',
    voiceDefault: 'Suara bawaan',
    voiceEnhanced: 'Ditingkatkan',
    voiceMale: 'Pria',
    voiceFemale: 'Wanita',
    noVoice: 'Perangkat ini tidak punya suara untuk bahasa ini, jadi pemberitahuan datang dengan teksnya dan nada tenang.',
    exactTitle: 'Alarm & pengingat',
    exactWhy: 'Agar azan dimulai tepat waktu, Android memerlukan izin Anda untuk «Alarm & pengingat». Kami hanya memakainya untuk salat yang Anda pilihkan azan lengkap, dan Anda dapat mencabutnya kapan saja.',
    exactOpen: 'Buka pengaturan',
    exactLater: 'Nanti saja',
    alarmDenied: 'Alarm tidak diizinkan di pengaturan perangkat, jadi awal azan diputar dalam pemberitahuan.',
    iqama: 'Pengingat iqamah',
    iqamaWhen: '{n} menit setelah azan',
    iqamaBody: 'Sudah waktunya iqamah salat {p}',
    playing: 'Azan {p}',
    stop: 'Hentikan',
    channel: '{p}: {s}',
    sources: 'Rekaman azan, semuanya diterbitkan dengan lisensi terbuka seperti tertera di halamannya:',
    sourcesPermission: 'Rekaman para muazin Dua Masjid Suci, digunakan dengan izin:',
  },
  ms: {
    section: 'Bunyi untuk setiap solat',
    intro: 'Pilih apa yang kedengaran apabila masuk waktu setiap solat, dan daripada rakaman mana.',
    modes: { system: 'Bunyi sistem', full: 'Azan penuh', short: 'Permulaan azan', calm: 'Nada tenang', spoken: 'Peringatan suara', vibrate: 'Getar sahaja', silent: 'Senyap' },
    fajrShort: 'Permulaan azan Subuh',
    muezzin: 'Azan dari',
    places: { doha: 'Doha', egypt: 'Mesir' },
    mosques: { makkah: 'Masjid Al-Haraam', madinah: 'Masjid Nabawi' },
    preview: 'Dengar',
    stopPreview: 'Henti',
    previewFailed: 'Bunyi belum bermula; cuba sebentar lagi',
    volume: 'Kelantangan azan',
    volumeHint: 'Untuk azan dalam aplikasi dan mendengar di sini, serta azan penuh di Android. Di iPhone, bunyi pemberitahuan mengikut kelantangan peranti.',
    fullAlarm: 'Azan penuh dimainkan sebagai penggera sistem, walaupun telefon dalam mod senyap, dengan butang Henti.',
    fullFallback: 'Permulaan azan dimainkan dalam pemberitahuan, dan azan penuh dalam aplikasi.',
    fullAndroid: 'Azan penuh dimainkan, dengan butang «Henti» dalam pemberitahuannya.',
    vibrateIos: 'iPhone bergetar jika getaran dihidupkan dalam tetapan Bunyi & Haptik.',
    spokenHint: 'Bunyi dibuat sekali pada peranti anda dengan salah satu suaranya; tiada apa yang dihantar.',
    voice: 'Suara',
    voiceDefault: 'Suara lalai',
    voiceEnhanced: 'Dipertingkat',
    voiceMale: 'Lelaki',
    voiceFemale: 'Wanita',
    noVoice: 'Peranti ini tiada suara untuk bahasa ini, jadi pemberitahuan tiba dengan teksnya dan nada tenang.',
    exactTitle: 'Penggera & peringatan',
    exactWhy: 'Supaya azan bermula tepat pada waktunya, Android memerlukan kebenaran anda untuk «Penggera & peringatan». Kami menggunakannya hanya untuk solat yang anda pilih azan penuh, dan anda boleh menariknya bila-bila masa.',
    exactOpen: 'Buka tetapan',
    exactLater: 'Bukan sekarang',
    alarmDenied: 'Penggera tidak dibenarkan dalam tetapan peranti, jadi permulaan azan dimainkan dalam pemberitahuan.',
    iqama: 'Peringatan iqamah',
    iqamaWhen: '{n} minit selepas azan',
    iqamaBody: 'Sudah tiba waktu iqamah solat {p}',
    playing: 'Azan {p}',
    stop: 'Henti',
    channel: '{p}: {s}',
    sources: 'Rakaman azan, semuanya diterbitkan dengan lesen terbuka seperti di halamannya:',
    sourcesPermission: 'Rakaman para muazin Dua Masjid Suci, digunakan dengan kebenaran:',
  },
  tr: {
    section: 'Her namaz için ayrı ses',
    intro: 'Her namaz vakti girdiğinde ne duyulacağını ve hangi kayıttan olacağını seçin.',
    modes: { system: 'Sistem sesi', full: 'Ezanın tamamı', short: 'Ezanın başı', calm: 'Sakin ton', spoken: 'Sesli hatırlatma', vibrate: 'Yalnızca titreşim', silent: 'Sessiz' },
    fajrShort: 'Sabah ezanının başı',
    muezzin: 'Ezan nereden',
    places: { doha: 'Doha', egypt: 'Mısır' },
    mosques: { makkah: 'Mescid-i Haram', madinah: 'Mescid-i Nebevî' },
    preview: 'Dinle',
    stopPreview: 'Durdur',
    previewFailed: 'Ses şu an başlamadı; biraz sonra yeniden deneyin',
    volume: 'Ezan ses düzeyi',
    volumeHint: 'Uygulama içindeki ezan ve buradaki dinleme için, Android’de ezanın tamamı için. iPhone’da bildirim sesi cihazın ses düzeyini izler.',
    fullAlarm: 'Ezanın tamamı, telefon sessizdeyken bile sistem alarmı olarak çalar; üzerinde Durdur düğmesi vardır.',
    fullFallback: 'Bildirimde ezanın başı, uygulama içinde ezanın tamamı çalar.',
    fullAndroid: 'Ezanın tamamı çalar; bildiriminde «Durdur» düğmesi vardır.',
    vibrateIos: 'Ses ve Dokunuş ayarlarında titreşim açıksa iPhone titrer.',
    spokenHint: 'Ses, cihazınızda onun seslerinden biriyle bir kez oluşturulur; hiçbir şey gönderilmez.',
    voice: 'Ses',
    voiceDefault: 'Varsayılan ses',
    voiceEnhanced: 'Geliştirilmiş',
    voiceMale: 'Erkek',
    voiceFemale: 'Kadın',
    noVoice: 'Bu cihazda bu dil için ses yok; bildirim metniyle ve sakin bir tonla gelir.',
    exactTitle: 'Alarmlar ve hatırlatıcılar',
    exactWhy: 'Ezanın tam vaktinde başlaması için Android, «Alarmlar ve hatırlatıcılar» izninize ihtiyaç duyar. Bunu yalnızca ezanın tamamını seçtiğiniz namazlar için kullanırız; izni istediğiniz zaman geri alabilirsiniz.',
    exactOpen: 'Ayarı aç',
    exactLater: 'Şimdi değil',
    alarmDenied: 'Cihaz ayarlarında alarma izin verilmedi; bildirimde ezanın başı çalar.',
    iqama: 'Kamet hatırlatması',
    iqamaWhen: 'Ezandan {n} dakika sonra',
    iqamaBody: '{p} namazının kamet vakti geldi',
    playing: '{p} ezanı',
    stop: 'Durdur',
    channel: '{p}: {s}',
    sources: 'Ezan kayıtları; hepsi sayfalarında görüldüğü gibi açık lisansla yayımlanmıştır:',
    sourcesPermission: 'İki Kutsal Mescid müezzinlerinin kayıtları, izinle kullanılmaktadır:',
  },
  fr: {
    section: 'Un son pour chaque prière',
    intro: 'Choisissez ce que vous entendez à l’entrée de chaque prière, et quel enregistrement.',
    modes: { system: 'Son du système', full: 'Adhan complet', short: 'Début de l’adhan', calm: 'Tonalité douce', spoken: 'Rappel vocal', vibrate: 'Vibreur seul', silent: 'Silencieux' },
    fajrShort: 'Début de l’adhan du Fajr',
    muezzin: 'Adhan de',
    places: { doha: 'Doha', egypt: 'Égypte' },
    mosques: { makkah: 'La Mosquée sacrée', madinah: 'La Mosquée du Prophète' },
    preview: 'Écouter',
    stopPreview: 'Arrêter',
    previewFailed: 'Le son n’a pas démarré ; réessayez dans un instant',
    volume: 'Volume de l’adhan',
    volumeHint: 'Pour l’adhan dans l’application et l’écoute ici, et pour l’adhan complet sur Android. Sur iPhone, le son de l’alerte suit le volume de l’appareil.',
    fullAlarm: 'L’adhan complet sonne comme une alarme du système, même en mode silencieux, avec un bouton Arrêter.',
    fullFallback: 'Le début de l’adhan sonne dans l’alerte, et l’adhan complet dans l’application.',
    fullAndroid: 'L’adhan complet sonne, avec un bouton « Arrêter » dans sa notification.',
    vibrateIos: 'L’iPhone vibre si la vibration est activée dans les réglages Sons et vibrations.',
    spokenHint: 'Le son est créé une fois sur votre appareil avec l’une de ses voix ; rien n’est envoyé.',
    voice: 'Voix',
    voiceDefault: 'Voix par défaut',
    voiceEnhanced: 'Améliorée',
    voiceMale: 'Homme',
    voiceFemale: 'Femme',
    noVoice: 'Cet appareil n’a pas de voix pour cette langue : l’alerte arrive avec son texte et une tonalité douce.',
    exactTitle: 'Alarmes et rappels',
    exactWhy: 'Pour que l’adhan commence à l’heure exacte, Android a besoin de votre autorisation « Alarmes et rappels ». Nous ne l’utilisons que pour les prières où vous avez choisi l’adhan complet, et vous pouvez la retirer à tout moment.',
    exactOpen: 'Ouvrir le réglage',
    exactLater: 'Plus tard',
    alarmDenied: 'Les alarmes ne sont pas autorisées dans les réglages de l’appareil : le début de l’adhan sonne dans l’alerte.',
    iqama: 'Rappel de l’iqama',
    iqamaWhen: '{n} minutes après l’adhan',
    iqamaBody: 'C’est l’heure de l’iqama de la prière de {p}',
    playing: 'Adhan de {p}',
    stop: 'Arrêter',
    channel: '{p} : {s}',
    sources: 'Les enregistrements de l’adhan, tous publiés sous licence ouverte comme indiqué sur leurs pages :',
    sourcesPermission: 'Les enregistrements des muezzins des deux Saintes Mosquées, utilisés avec permission :',
  },
  es: {
    section: 'Un sonido para cada oración',
    intro: 'Elige qué se oye al entrar cada oración y de qué grabación.',
    modes: { system: 'Sonido del sistema', full: 'Adhan completo', short: 'Inicio del adhan', calm: 'Tono suave', spoken: 'Aviso hablado', vibrate: 'Solo vibración', silent: 'Silencio' },
    fajrShort: 'Inicio del adhan del Fayr',
    muezzin: 'Adhan de',
    places: { doha: 'Doha', egypt: 'Egipto' },
    mosques: { makkah: 'La Mezquita Sagrada', madinah: 'La Mezquita del Profeta' },
    preview: 'Escuchar',
    stopPreview: 'Detener',
    previewFailed: 'El sonido no empezó ahora; inténtalo de nuevo en un momento',
    volume: 'Volumen del adhan',
    volumeHint: 'Para el adhan dentro de la app y para escuchar aquí, y para el adhan completo en Android. En iPhone, el sonido del aviso sigue el volumen del dispositivo.',
    fullAlarm: 'El adhan completo suena como una alarma del sistema, incluso con el teléfono en silencio, con un botón Detener.',
    fullFallback: 'El inicio del adhan suena en el aviso, y el adhan completo dentro de la app.',
    fullAndroid: 'Suena el adhan completo, con un botón «Detener» en su notificación.',
    vibrateIos: 'El iPhone vibra si la vibración está activada en Sonidos y vibraciones.',
    spokenHint: 'El sonido se crea una vez en tu dispositivo con una de sus voces; no se envía nada.',
    voice: 'Voz',
    voiceDefault: 'Voz predeterminada',
    voiceEnhanced: 'Mejorada',
    voiceMale: 'Hombre',
    voiceFemale: 'Mujer',
    noVoice: 'Este dispositivo no tiene voz para este idioma, así que el aviso llega con su texto y un tono suave.',
    exactTitle: 'Alarmas y recordatorios',
    exactWhy: 'Para que el adhan empiece justo a su hora, Android necesita tu permiso de «Alarmas y recordatorios». Solo lo usamos para las oraciones en las que elegiste el adhan completo, y puedes retirarlo cuando quieras.',
    exactOpen: 'Abrir el ajuste',
    exactLater: 'Ahora no',
    alarmDenied: 'Las alarmas no están permitidas en los ajustes del dispositivo, así que el inicio del adhan suena en el aviso.',
    iqama: 'Aviso de la iqama',
    iqamaWhen: '{n} minutos después del adhan',
    iqamaBody: 'Es la hora de la iqama de la oración de {p}',
    playing: 'Adhan de {p}',
    stop: 'Detener',
    channel: '{p}: {s}',
    sources: 'Las grabaciones del adhan, todas publicadas con licencia abierta como figura en sus páginas:',
    sourcesPermission: 'Las grabaciones de los muecines de las dos Mezquitas Sagradas, usadas con permiso:',
  },
  bn: {
    section: 'প্রতিটি নামাজের নিজস্ব আওয়াজ',
    intro: 'প্রতিটি নামাজের সময় শুরু হলে কী শোনা যাবে, আর কোন রেকর্ডিং থেকে, তা বেছে নিন।',
    modes: { system: 'সিস্টেমের আওয়াজ', full: 'পূর্ণ আজান', short: 'আজানের শুরু', calm: 'শান্ত সুর', spoken: 'কণ্ঠে স্মরণ', vibrate: 'শুধু কম্পন', silent: 'নীরব' },
    fajrShort: 'ফজরের আজানের শুরু',
    muezzin: 'আজান কোথা থেকে',
    places: { doha: 'দোহা', egypt: 'মিশর' },
    mosques: { makkah: 'মসজিদুল-হারাম', madinah: 'মসজিদে নববী' },
    preview: 'শুনুন',
    stopPreview: 'থামান',
    previewFailed: 'আওয়াজ এখন শুরু হয়নি; একটু পরে আবার চেষ্টা করুন',
    volume: 'আজানের ভলিউম',
    volumeHint: 'অ্যাপের ভেতরের আজান ও এখানে শোনার জন্য, এবং অ্যান্ড্রয়েডে পূর্ণ আজানের জন্য। আইফোনে বিজ্ঞপ্তির আওয়াজ ডিভাইসের ভলিউম অনুসরণ করে।',
    fullAlarm: 'পূর্ণ আজান সিস্টেমের অ্যালার্ম হিসেবে বাজে, ফোন নীরব থাকলেও, আর তাতে থামানোর বোতাম থাকে।',
    fullFallback: 'বিজ্ঞপ্তিতে আজানের শুরু বাজে, আর অ্যাপের ভেতরে পূর্ণ আজান।',
    fullAndroid: 'পূর্ণ আজান বাজে, আর এর বিজ্ঞপ্তিতে «থামান» বোতাম থাকে।',
    vibrateIos: 'সাউন্ড ও হ্যাপটিক্স সেটিংসে কম্পন চালু থাকলে আইফোন কাঁপে।',
    spokenHint: 'আওয়াজটি আপনার ডিভাইসে তার কোনো কণ্ঠে একবার তৈরি হয়; কিছুই পাঠানো হয় না।',
    voice: 'কণ্ঠ',
    voiceDefault: 'ডিফল্ট কণ্ঠ',
    voiceEnhanced: 'উন্নত',
    voiceMale: 'পুরুষ',
    voiceFemale: 'নারী',
    noVoice: 'এই ডিভাইসে এই ভাষার কোনো কণ্ঠ নেই, তাই বিজ্ঞপ্তি তার লেখা ও শান্ত সুরসহ আসে।',
    exactTitle: 'অ্যালার্ম ও রিমাইন্ডার',
    exactWhy: 'আজান যেন ঠিক সময়ে শুরু হয়, সেজন্য অ্যান্ড্রয়েডের «অ্যালার্ম ও রিমাইন্ডার»-এর অনুমতি দরকার। যে নামাজগুলোর জন্য আপনি পূর্ণ আজান বেছেছেন, শুধু সেগুলোর জন্যই আমরা এটি ব্যবহার করি, আর আপনি যেকোনো সময় তা প্রত্যাহার করতে পারেন।',
    exactOpen: 'সেটিং খুলুন',
    exactLater: 'এখন নয়',
    alarmDenied: 'ডিভাইসের সেটিংসে অ্যালার্মের অনুমতি নেই, তাই বিজ্ঞপ্তিতে আজানের শুরু বাজে।',
    iqama: 'ইকামতের স্মরণ',
    iqamaWhen: 'আজানের {n} মিনিট পরে',
    iqamaBody: '{p}-এর নামাজের ইকামতের সময় হয়েছে',
    playing: '{p}-এর আজান',
    stop: 'থামান',
    channel: '{p}: {s}',
    sources: 'আজানের রেকর্ডিংগুলো, সবই তাদের পৃষ্ঠায় যেমন আছে তেমন উন্মুক্ত লাইসেন্সে প্রকাশিত:',
    sourcesPermission: 'দুই পবিত্র মসজিদের মুয়াজ্জিনদের রেকর্ডিং, অনুমতি নিয়ে ব্যবহৃত:',
  },
  hi: {
    section: 'हर नमाज़ की अपनी आवाज़',
    intro: 'हर नमाज़ का वक़्त शुरू होने पर क्या सुनाई दे और किस रिकॉर्डिंग से, यह चुनें।',
    modes: { system: 'सिस्टम की आवाज़', full: 'पूरी अज़ान', short: 'अज़ान की शुरुआत', calm: 'शांत धुन', spoken: 'आवाज़ में याद दिलाना', vibrate: 'केवल कंपन', silent: 'मौन' },
    fajrShort: 'फ़ज्र की अज़ान की शुरुआत',
    muezzin: 'अज़ान कहाँ से',
    places: { doha: 'दोहा', egypt: 'मिस्र' },
    mosques: { makkah: 'मस्जिदे ह़राम', madinah: 'मस्जिद-ए-नबवी' },
    preview: 'सुनें',
    stopPreview: 'रोकें',
    previewFailed: 'आवाज़ अभी शुरू नहीं हुई; थोड़ी देर बाद फिर कोशिश करें',
    volume: 'अज़ान की आवाज़ का स्तर',
    volumeHint: 'ऐप के अंदर अज़ान और यहाँ सुनने के लिए, और एंड्रॉयड पर पूरी अज़ान के लिए। आईफ़ोन पर सूचना की आवाज़ डिवाइस की आवाज़ के अनुसार होती है।',
    fullAlarm: 'पूरी अज़ान सिस्टम के अलार्म से बजती है, फ़ोन साइलेंट हो तब भी, और उस पर रोकने का बटन होता है।',
    fullFallback: 'सूचना में अज़ान की शुरुआत बजती है, और पूरी अज़ान ऐप के अंदर।',
    fullAndroid: 'पूरी अज़ान बजती है, और उसकी सूचना में «रोकें» बटन होता है।',
    vibrateIos: 'ध्वनि और हैप्टिक्स सेटिंग्स में कंपन चालू हो तो आईफ़ोन कंपन करता है।',
    spokenHint: 'आवाज़ आपके डिवाइस पर उसकी किसी आवाज़ से एक बार बनती है; कुछ भी भेजा नहीं जाता।',
    voice: 'आवाज़',
    voiceDefault: 'डिफ़ॉल्ट आवाज़',
    voiceEnhanced: 'बेहतर',
    voiceMale: 'पुरुष',
    voiceFemale: 'महिला',
    noVoice: 'इस डिवाइस में इस भाषा की कोई आवाज़ नहीं, इसलिए सूचना अपने पाठ और शांत धुन के साथ आती है।',
    exactTitle: 'अलार्म और रिमाइंडर',
    exactWhy: 'अज़ान ठीक समय पर शुरू हो, इसके लिए एंड्रॉयड को «अलार्म और रिमाइंडर» की आपकी अनुमति चाहिए। हम इसे केवल उन्हीं नमाज़ों के लिए इस्तेमाल करते हैं जिनके लिए आपने पूरी अज़ान चुनी है, और आप इसे कभी भी वापस ले सकते हैं।',
    exactOpen: 'सेटिंग खोलें',
    exactLater: 'अभी नहीं',
    alarmDenied: 'डिवाइस की सेटिंग्स में अलार्म की अनुमति नहीं है, इसलिए सूचना में अज़ान की शुरुआत बजती है।',
    iqama: 'इक़ामत की याद',
    iqamaWhen: 'अज़ान के {n} मिनट बाद',
    iqamaBody: '{p} की नमाज़ की इक़ामत का समय हो गया',
    playing: '{p} की अज़ान',
    stop: 'रोकें',
    channel: '{p}: {s}',
    sources: 'अज़ान की रिकॉर्डिंग, सभी अपने पन्नों के अनुसार खुले लाइसेंस के तहत प्रकाशित:',
    sourcesPermission: 'दोनों पवित्र मस्जिदों के मुअज़्ज़िनों की रिकॉर्डिंग, अनुमति से प्रयुक्त:',
  },
}

/** The recordings other than Doha's (ADHAN_CREDIT, alert-strings.ts), as their pages give them: shown on «عن التطبيق»
 *  alone, after the muezzin's place (CLAUDE.md §14: the person's name nowhere else). licenses/adhan-egypt.md. */
export const ADHAN_SOURCES = [{ place: 'egypt', name: 'Adhan From Egypt Abdulnasser Harak', url: 'https://archive.org/details/adhan-from-egypt-abdulnasser-harak', mark: 'Public Domain Mark 1.0' }] as const

export const ADHAN_TEXT: Record<string, AdhanText> = withPacks<AdhanText>('web/src/native/adhan-strings.ts#ADHAN_TEXT', ADHAN_TEXT_BASE)

/** The spoken reminder's words (add-on 0072-add161 §١.3: «حان الآن موعد صلاة الظهر» in the person's language): Arabic
 *  and English as written here, every other language the bell's own words (notify-text.ts PUSH_TEXT `now`, already in
 *  the 32), so the voice says what the alert says. «{p}» the prayer's name as the interface writes it. */
const SPOKEN_AR = 'حان الآن موعد صلاة {p}'
const SPOKEN_EN = 'It is now time for {p} prayer'
export function spokenText(lang: string, prayer: string): string {
  const s = PUSH_TEXT[lang] ?? PUSH_TEXT.ar
  const name = s.prayer[prayer] ?? prayer
  return (lang === 'ar' ? SPOKEN_AR : lang === 'en' ? SPOKEN_EN : s.now).replace('{p}', name)
}
export const prayerName = (lang: string, prayer: string) => (PUSH_TEXT[lang] ?? PUSH_TEXT.ar).prayer[prayer] ?? prayer

/** The Fajr clip's name (add-on 0072-add275, the coordinator's word): the adhan's own words, never translated, in Arabic
 *  letters in every language; outside Arabic after the language's own name of Fajr (its push text), the Arabic isolated
 *  (U+2068 … U+2069) so a left-to-right line keeps it whole. No new string to translate. */
export const TATHWIB_AR = 'الصلاة خير من النوم'
export const tathwibLabel = (lang: string) => (lang === 'ar' ? TATHWIB_AR : `${prayerName(lang, 'fajr')}: \u2068${TATHWIB_AR}\u2069`)
