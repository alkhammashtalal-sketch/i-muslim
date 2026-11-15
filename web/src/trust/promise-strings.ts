// «وعدنا» (add-on 0072-add174 §1, idea #1), in the settings and in «عن التطبيق» (OurPromise.tsx). Each line says only
// what is literally true, checked in the code, the build's dependencies and the store privacy files before it was
// written; the evidence of each line, by file and line, is relay/w1/0072-review-queue/research-1.3/promise-evidence.md,
// and worker/test/promise-erase-0072-add174.test.ts fails if a later change breaks one (an ad, analytics or crash SDK,
// an in-app purchase, a tracking flag, a key that leaves the device). What does leave the phone is said as it is: the
// daily limit's code on our server, and crash reports through the stores' own tools (decision ج4), the latter in the
// iPhone/Android app only. The Arabic as written here; English reviewed like the rest; the other eight beside them and
// the later languages in their packs (web/src/i18n/packs/<code>.json) are our machine translation (method 2), marked
// «ترجمة آلية» like every interface string. Calm and short, no exclamation, no marketing word (CLAUDE.md §11).
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'

export type PromiseText = {
  /** The heading. */
  title: string
  /** No ad SDK, no ad code, no advertising identifier. */
  ads: string
  /** No account, no analytics or tracking library; NSPrivacyTracking false. */
  tracking: string
  /** No in-app purchase in either store; every reciter and tafsir free. */
  paid: string
  /** The person's data stays on the device (and in their own iCloud on the iPhone), never on our server. */
  device: string
  /** The daily limit's code: HMAC of the address and the day (worker/src/lib/keys.ts), deleted after seven days. */
  limit: string
  /** In the app only: crash reports are the phone system's, to Apple or Google, when the person allowed it. */
  crash: string
}

/** The lines in their order; `crash` only in the iPhone/Android app. */
export const PROMISE_LINES = ['ads', 'tracking', 'paid', 'device', 'limit', 'crash'] as const satisfies readonly (keyof PromiseText)[]
/** The lines shown on this platform: the crash reports' line in the iPhone/Android app only. */
export const promiseLines = (native: boolean) => PROMISE_LINES.filter((k) => k !== 'crash' || native)

const PROMISE_BASE: Record<BaseLang, PromiseText> = {
  ar: {
    title: "وعدنا",
    ads: "بلا إعلانات.",
    tracking: "بلا تتبع: لا حساب، ولا مكتبة إحصاء أو تتبع في التطبيق.",
    paid: "بلا حزم مدفوعة: كل القرّاء وكل التفاسير بلا ثمن، ولا شراء داخل التطبيق.",
    device: "علاماتك وملاحظاتك وتقدّمك تُحفظ على جهازك، ولا تصل إلى خادمنا.",
    limit: "لحدّ الاستعمال اليومي يصنع خادمنا من عنوان جهازك رمزًا يتغير كل يوم ويُحذف بعد أسبوع، ولا يحفظ العنوان نفسه.",
    crash: "لا يرسل التطبيق تقارير أعطال، وإنما يرسلها نظام جوالك إلى أبل أو جوجل إن سمحت بذلك في إعداداته.",
  },
  en: {
    title: "Our promise",
    ads: "No ads.",
    tracking: "No tracking: no account, and no analytics or tracking library in the app.",
    paid: "No paid packs: every reciter and every tafsir is free, with no in-app purchases.",
    device: "Your bookmarks, notes and progress are kept on your device and do not reach our server.",
    limit: "For the daily usage limit, our server makes a code from your device’s address that changes every day and is deleted after a week; the address itself is not kept.",
    crash: "The app sends no crash reports. Your phone’s system sends them to Apple or Google if you allowed it in its settings.",
  },
  ur: {
    title: "ہمارا وعدہ",
    ads: "کوئی اشتہار نہیں۔",
    tracking: "کوئی ٹریکنگ نہیں: نہ کوئی اکاؤنٹ، نہ ایپ میں تجزیے یا ٹریکنگ کی کوئی لائبریری۔",
    paid: "کوئی ادا شدہ پیکج نہیں: ہر قاری اور ہر تفسیر مفت ہے، اور ایپ کے اندر کوئی خریداری نہیں۔",
    device: "آپ کے نشانات، نوٹس اور پیش رفت آپ کے آلے پر محفوظ کیے جاتے ہیں اور ہمارے سرور تک نہیں پہنچتے۔",
    limit: "روزانہ استعمال کی حد کے لیے ہمارا سرور آپ کے آلے کے پتے سے ایک کوڈ بناتا ہے جو ہر دن بدل جاتا ہے اور ایک ہفتے بعد حذف ہو جاتا ہے؛ پتا خود محفوظ نہیں کیا جاتا۔",
    crash: "ایپ کریش رپورٹس نہیں بھیجتی۔ اگر آپ نے فون کی ترتیبات میں اجازت دی ہو تو آپ کے فون کا سسٹم انہیں ایپل یا گوگل کو بھیجتا ہے۔",
  },
  id: {
    title: "Janji kami",
    ads: "Tanpa iklan.",
    tracking: "Tanpa pelacakan: tanpa akun, dan tanpa pustaka analitik atau pelacakan di aplikasi.",
    paid: "Tanpa paket berbayar: setiap qari dan setiap tafsir gratis, tanpa pembelian dalam aplikasi.",
    device: "Penanda, catatan, dan kemajuan Anda disimpan di perangkat Anda dan tidak sampai ke server kami.",
    limit: "Untuk batas penggunaan harian, server kami membuat kode dari alamat perangkat Anda yang berganti setiap hari dan dihapus setelah seminggu; alamat itu sendiri tidak disimpan.",
    crash: "Aplikasi tidak mengirim laporan kerusakan. Sistem ponsel Anda yang mengirimnya ke Apple atau Google jika Anda mengizinkannya di pengaturannya.",
  },
  ms: {
    title: "Janji kami",
    ads: "Tiada iklan.",
    tracking: "Tiada penjejakan: tiada akaun, dan tiada pustaka analitik atau penjejakan dalam aplikasi.",
    paid: "Tiada pakej berbayar: setiap qari dan setiap tafsir percuma, tanpa pembelian dalam aplikasi.",
    device: "Penanda, nota dan kemajuan anda disimpan pada peranti anda dan tidak sampai ke pelayan kami.",
    limit: "Untuk had penggunaan harian, pelayan kami membuat kod daripada alamat peranti anda yang bertukar setiap hari dan dipadam selepas seminggu; alamat itu sendiri tidak disimpan.",
    crash: "Aplikasi tidak menghantar laporan ranap. Sistem telefon anda yang menghantarnya kepada Apple atau Google jika anda membenarkannya dalam tetapannya.",
  },
  tr: {
    title: "Sözümüz",
    ads: "Reklam yok.",
    tracking: "Takip yok: hesap yok, uygulamada analiz veya takip kütüphanesi yok.",
    paid: "Ücretli paket yok: her kâri ve her tefsir ücretsizdir, uygulama içi satın alma yoktur.",
    device: "Yer imleriniz, notlarınız ve ilerlemeniz cihazınızda saklanır, sunucumuza ulaşmaz.",
    limit: "Günlük kullanım sınırı için sunucumuz cihazınızın adresinden her gün değişen ve bir hafta sonra silinen bir kod üretir; adresin kendisi saklanmaz.",
    crash: "Uygulama çökme raporu göndermez. Telefonunuzun ayarlarında izin verdiyseniz, telefonunuzun sistemi bunları Apple veya Google’a gönderir.",
  },
  fr: {
    title: "Notre promesse",
    ads: "Sans publicité.",
    tracking: "Sans pistage : pas de compte, et aucune bibliothèque d’analyse ou de pistage dans l’application.",
    paid: "Sans offre payante : chaque récitateur et chaque tafsir sont gratuits, sans achat intégré.",
    device: "Vos signets, vos notes et votre progression sont gardés sur votre appareil et n’arrivent pas à notre serveur.",
    limit: "Pour la limite d’usage quotidienne, notre serveur tire de l’adresse de votre appareil un code qui change chaque jour et est effacé au bout d’une semaine ; l’adresse elle-même n’est pas gardée.",
    crash: "L’application n’envoie aucun rapport de plantage. C’est le système de votre téléphone qui les envoie à Apple ou à Google, si vous l’avez permis dans ses réglages.",
  },
  es: {
    title: "Nuestra promesa",
    ads: "Sin anuncios.",
    tracking: "Sin rastreo: sin cuenta y sin ninguna biblioteca de analítica o rastreo en la aplicación.",
    paid: "Sin paquetes de pago: cada recitador y cada tafsir son gratuitos, sin compras dentro de la aplicación.",
    device: "Tus marcadores, notas y progreso se guardan en tu dispositivo y no llegan a nuestro servidor.",
    limit: "Para el límite de uso diario, nuestro servidor crea a partir de la dirección de tu dispositivo un código que cambia cada día y se borra al cabo de una semana; la dirección en sí no se guarda.",
    crash: "La aplicación no envía informes de fallos. Es el sistema de tu teléfono el que los envía a Apple o a Google, si lo permitiste en sus ajustes.",
  },
  bn: {
    title: "আমাদের প্রতিশ্রুতি",
    ads: "কোনো বিজ্ঞাপন নেই।",
    tracking: "কোনো ট্র্যাকিং নেই: কোনো অ্যাকাউন্ট নেই, আর অ্যাপে কোনো বিশ্লেষণ বা ট্র্যাকিং লাইব্রেরি নেই।",
    paid: "কোনো পেইড প্যাক নেই: প্রত্যেক কারি ও প্রত্যেক তাফসির বিনামূল্যে, অ্যাপের ভেতরে কোনো কেনাকাটা নেই।",
    device: "আপনার বুকমার্ক, নোট ও অগ্রগতি আপনার ডিভাইসে রাখা হয় এবং আমাদের সার্ভারে পৌঁছায় না।",
    limit: "দৈনিক ব্যবহারসীমার জন্য আমাদের সার্ভার আপনার ডিভাইসের ঠিকানা থেকে একটি কোড বানায়, যা প্রতিদিন বদলায় এবং এক সপ্তাহ পরে মুছে যায়; ঠিকানাটি নিজে রাখা হয় না।",
    crash: "অ্যাপ কোনো ক্র্যাশ রিপোর্ট পাঠায় না। আপনি ফোনের সেটিংসে অনুমতি দিলে আপনার ফোনের সিস্টেম সেগুলো Apple বা Google-কে পাঠায়।",
  },
  hi: {
    title: "हमारा वादा",
    ads: "कोई विज्ञापन नहीं।",
    tracking: "कोई ट्रैकिंग नहीं: कोई अकाउंट नहीं, और ऐप में कोई एनालिटिक्स या ट्रैकिंग लाइब्रेरी नहीं।",
    paid: "कोई पेड पैक नहीं: हर क़ारी और हर तफ़सीर मुफ़्त है, ऐप के अंदर कोई ख़रीदारी नहीं।",
    device: "आपके बुकमार्क, नोट्स और प्रगति आपके डिवाइस पर रखे जाते हैं और हमारे सर्वर तक नहीं पहुँचते।",
    limit: "रोज़ाना इस्तेमाल की सीमा के लिए हमारा सर्वर आपके डिवाइस के पते से एक कोड बनाता है जो हर दिन बदलता है और एक हफ़्ते बाद मिट जाता है; पता ख़ुद नहीं रखा जाता।",
    crash: "ऐप कोई क्रैश रिपोर्ट नहीं भेजता। अगर आपने फ़ोन की सेटिंग्स में अनुमति दी है, तो आपके फ़ोन का सिस्टम उन्हें Apple या Google को भेजता है।",
  },
}

export const PROMISE = withPacks<PromiseText>('web/src/trust/promise-strings.ts#PROMISE', PROMISE_BASE)
