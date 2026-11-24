// «جرّب الأذان الآن» and the honest line under «لكل صلاة صوتها» (add-on 0072-add248 §2.3, §2.4): what the silent switch
// and a Focus do to the prayer's sound, the button that sends a real adhan alert in ten seconds, and what it answers.
// Arabic and English written here, the eight beside them; the 22 packs, ko and ak ff lg ln om rn hold theirs
// (web/src/i18n/packs, ready-ui/ko.json, scripts/anylang/ui-human-1.3.1) through withPacks; a language with none reads the
// English. Calm, short, no exclamation (CLAUDE.md §11). `{n}`: the seconds, in the reader's digits.
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'

export type AdhanTryText = {
  /** Under the setting: the silent switch and a Focus mute a notification's sound; «استمع» here plays anyway. */
  help: string
  /** The button. */
  test: string
  /** After it: the alert comes in {n} seconds. */
  testSoon: string
  /** The system's sound setting for the app's notifications is off. */
  soundOff: string
  /** No prayer alert is on: nothing rings at prayer time until one is. */
  bellsOff: string
  /** The test alert's own title and body. */
  testTitle: string
  testBody: string
}

export const ADHAN_TRY_TABLE_ID = 'web/src/native/adhan-try-strings.ts#ADHAN_TRY_TEXT'

const ADHAN_TRY_TEXT_BASE: Record<BaseLang, AdhanTryText> = {
  ar: {
    help: "الوضع الصامت و«التركيز» يُسكتان صوت التنبيهات، فأبقِ الرنين مفعّلًا ليُسمع الأذان في وقت الصلاة. أما الاستماع هنا فيعمل ولو كان الجوال صامتًا.",
    test: "جرّب الأذان الآن",
    testSoon: "يصلك تنبيه بالأذان بعد {n} ثوانٍ. أبقِ الرنين مفعّلًا لتسمعه.",
    soundOff: "أصوات إشعارات التطبيق مطفأة. شغّلها من الإعدادات، ثم الإشعارات، ثم «مسلم».",
    bellsOff: "تنبيهات الصلاة لم تُفعَّل بعد. فعّل تنبيه كل صلاة من صفحة المواقيت ليصلك الأذان في وقته.",
    testTitle: "تجربة الأذان",
    testBody: "هكذا يُسمع الأذان عند دخول وقت الصلاة.",
  },
  en: {
    help: "Silent mode and Focus mute notification sounds, so keep the ringer on to hear the adhan at prayer time. Listening here works even when the phone is on silent.",
    test: "Try the adhan now",
    testSoon: "An adhan alert will arrive in {n} seconds. Keep the ringer on to hear it.",
    soundOff: "Sounds are off for this app’s notifications. Turn them on in Settings, then Notifications, then Muslim.",
    bellsOff: "Prayer alerts are not on yet. Turn on the alert for each prayer on the prayer times page so the adhan reaches you on time.",
    testTitle: "Adhan test",
    testBody: "This is how the adhan sounds when the prayer time comes.",
  },
  ur: {
    help: "سائلنٹ موڈ اور فوکس اطلاعات کی آواز بند کر دیتے ہیں، اس لیے نماز کے وقت اذان سننے کے لیے رِنگر آن رکھیں۔ یہاں سننا فون خاموش ہونے پر بھی کام کرتا ہے۔",
    test: "ابھی اذان آزمائیں",
    testSoon: "{n} سیکنڈ میں اذان کی اطلاع آئے گی۔ اسے سننے کے لیے رِنگر آن رکھیں۔",
    soundOff: "اس ایپ کی اطلاعات کی آوازیں بند ہیں۔ انہیں ترتیبات، پھر اطلاعات، پھر «مسلم» میں آن کریں۔",
    bellsOff: "نماز کی اطلاعات ابھی آن نہیں ہیں۔ اوقاتِ نماز کے صفحے پر ہر نماز کی اطلاع آن کریں تاکہ اذان وقت پر پہنچے۔",
    testTitle: "اذان کی آزمائش",
    testBody: "نماز کا وقت آنے پر اذان ایسے سنائی دیتی ہے۔",
  },
  id: {
    help: "Mode senyap dan Fokus membisukan suara notifikasi, jadi biarkan dering menyala agar azan terdengar saat waktu salat. Mendengarkan di sini tetap berbunyi meski ponsel dalam mode senyap.",
    test: "Coba azan sekarang",
    testSoon: "Notifikasi azan akan datang dalam {n} detik. Biarkan dering menyala agar terdengar.",
    soundOff: "Suara notifikasi aplikasi ini mati. Nyalakan di Pengaturan, lalu Notifikasi, lalu Muslim.",
    bellsOff: "Pengingat salat belum aktif. Aktifkan pengingat setiap salat di halaman waktu salat agar azan sampai tepat waktu.",
    testTitle: "Uji azan",
    testBody: "Beginilah azan terdengar saat waktu salat tiba.",
  },
  ms: {
    help: "Mod senyap dan Fokus membisukan bunyi pemberitahuan, jadi biarkan deringan dihidupkan supaya azan kedengaran pada waktu solat. Mendengar di sini tetap berbunyi walaupun telefon dalam mod senyap.",
    test: "Cuba azan sekarang",
    testSoon: "Pemberitahuan azan akan tiba dalam {n} saat. Biarkan deringan dihidupkan untuk mendengarnya.",
    soundOff: "Bunyi pemberitahuan aplikasi ini dimatikan. Hidupkan dalam Tetapan, kemudian Pemberitahuan, kemudian Muslim.",
    bellsOff: "Peringatan solat belum dihidupkan. Hidupkan peringatan setiap solat di halaman waktu solat supaya azan sampai tepat pada waktunya.",
    testTitle: "Ujian azan",
    testBody: "Begini bunyi azan apabila masuk waktu solat.",
  },
  tr: {
    help: "Sessiz mod ve Odak, bildirim seslerini kapatır; namaz vaktinde ezanı duymak için zil sesini açık tutun. Buradaki dinleme, telefon sessizdeyken de çalışır.",
    test: "Ezanı şimdi dene",
    testSoon: "{n} saniye içinde bir ezan bildirimi gelecek. Duymak için zil sesini açık tutun.",
    soundOff: "Bu uygulamanın bildirim sesleri kapalı. Ayarlar, ardından Bildirimler, ardından Muslim bölümünden açın.",
    bellsOff: "Namaz bildirimleri henüz açık değil. Ezanın vaktinde ulaşması için namaz vakitleri sayfasında her namazın bildirimini açın.",
    testTitle: "Ezan denemesi",
    testBody: "Namaz vakti girdiğinde ezan böyle duyulur.",
  },
  fr: {
    help: "Le mode silencieux et la Concentration coupent le son des notifications : gardez la sonnerie activée pour entendre l’adhan à l’heure de la prière. L’écoute ici fonctionne même téléphone en silencieux.",
    test: "Essayer l’adhan maintenant",
    testSoon: "Une alerte d’adhan arrivera dans {n} secondes. Gardez la sonnerie activée pour l’entendre.",
    soundOff: "Les sons des notifications de cette app sont désactivés. Activez-les dans Réglages, puis Notifications, puis Muslim.",
    bellsOff: "Les alertes de prière ne sont pas encore activées. Activez l’alerte de chaque prière sur la page des horaires pour que l’adhan vous parvienne à l’heure.",
    testTitle: "Test de l’adhan",
    testBody: "Voici comment l’adhan se fait entendre à l’heure de la prière.",
  },
  es: {
    help: "El modo silencio y Concentración silencian las notificaciones, así que mantén el timbre activado para oír el adhan a la hora de la oración. Escuchar aquí funciona aunque el teléfono esté en silencio.",
    test: "Probar el adhan ahora",
    testSoon: "Llegará un aviso del adhan en {n} segundos. Mantén el timbre activado para oírlo.",
    soundOff: "Los sonidos de las notificaciones de esta app están desactivados. Actívalos en Ajustes, luego Notificaciones, luego Muslim.",
    bellsOff: "Los avisos de oración aún no están activados. Activa el aviso de cada oración en la página de horarios para que el adhan te llegue a tiempo.",
    testTitle: "Prueba del adhan",
    testBody: "Así suena el adhan cuando llega la hora de la oración.",
  },
  bn: {
    help: "সাইলেন্ট মোড ও ফোকাস নোটিফিকেশনের শব্দ বন্ধ করে দেয়, তাই নামাজের সময় আজান শুনতে রিংগার চালু রাখুন। এখানে শোনা ফোন সাইলেন্টে থাকলেও কাজ করে।",
    test: "এখনই আজান পরীক্ষা করুন",
    testSoon: "{n} সেকেন্ডের মধ্যে একটি আজানের নোটিফিকেশন আসবে। শুনতে রিংগার চালু রাখুন।",
    soundOff: "এই অ্যাপের নোটিফিকেশনের শব্দ বন্ধ আছে। সেটিংস, তারপর নোটিফিকেশন, তারপর «মুসলিম»-এ গিয়ে চালু করুন।",
    bellsOff: "নামাজের সতর্কতা এখনো চালু হয়নি। আজান সময়মতো পেতে নামাজের সময়সূচি পাতায় প্রতিটি নামাজের সতর্কতা চালু করুন।",
    testTitle: "আজান পরীক্ষা",
    testBody: "নামাজের সময় হলে আজান এভাবে শোনা যায়।",
  },
  hi: {
    help: "साइलेंट मोड और फ़ोकस सूचनाओं की आवाज़ बंद कर देते हैं, इसलिए नमाज़ के समय अज़ान सुनने के लिए रिंगर चालू रखें। यहाँ सुनना फ़ोन साइलेंट होने पर भी काम करता है।",
    test: "अभी अज़ान आज़माएँ",
    testSoon: "{n} सेकंड में अज़ान की सूचना आएगी। उसे सुनने के लिए रिंगर चालू रखें।",
    soundOff: "इस ऐप की सूचनाओं की आवाज़ बंद है। इसे सेटिंग्स, फिर सूचनाएँ, फिर «मुस्लिम» में चालू करें।",
    bellsOff: "नमाज़ की सूचनाएँ अभी चालू नहीं हैं। अज़ान समय पर पहुँचे, इसके लिए नमाज़ के समय वाले पेज पर हर नमाज़ की सूचना चालू करें।",
    testTitle: "अज़ान की जाँच",
    testBody: "नमाज़ का समय होने पर अज़ान ऐसे सुनाई देती है।",
  },
}

export const ADHAN_TRY_TEXT: Record<string, AdhanTryText> = withPacks<AdhanTryText>(ADHAN_TRY_TABLE_ID, ADHAN_TRY_TEXT_BASE)
