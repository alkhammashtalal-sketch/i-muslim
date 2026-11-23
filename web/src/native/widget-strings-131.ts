// The new widgets' own words in 1.3.1 (add-on 0072-add246 §2–§3): the gallery's names and descriptions of the widgets
// added for every card of «يومك», and the few lines no screen of the app already says. Everything else the widgets
// write comes from the app's reviewed strings (the qudsi's title and count, «وِردي اليوم», the fasting calendar, the
// weather's states, «شاركهم الأجر», the shortcuts' names). Arabic and English written here; the eight beside them, the packs
// and the world languages with their own interface hold their translation (relay/w1/0072-review-queue/
// add246-widget-strings-reviewed.json: Haiku, Sonnet review add237 §3; ff Opus, Sonnet review), and a language with none reads
// English, never Arabic (add246 §5).
import type { Lang } from '../../../shared/api'
import { withPacks } from '../i18n/pack-core'

/** The new widgets (Widgets.swift MuslimKind): «اليوم», the qudsi, the wird, the khatma, the fasting days, «شاركهم
 *  الأجر» and the shortcuts. */
export type MoreKind = 'day' | 'qudsi' | 'wird' | 'khatma' | 'fasting' | 'shareAjr' | 'links'

export type MoreStrings = {
  names: Record<MoreKind, { name: string; desc: string }>
  /** «آخر قراءة {t}»: under the weather when it is not this hour's (no internet), {t} the reading's time. */
  lastReading: string
  /** The fasting widget's list. */
  fastingNext: string
  fastingNone: string
  /** The wird's ring: the memorised days of the plan, «{n} من {t}» beside it. */
  hifz: string
  /** The wird and the khatma widgets with no plan yet. */
  noPlan: string
  noKhatma: string
}

const ar: MoreStrings = {
  names: {
    day: { name: 'اليوم', desc: 'التاريخ الهجري والميلادي والمناسبة، والطقس، والصلاة القادمة.' },
    qudsi: { name: 'الحديث القدسي لليوم', desc: 'حديث قدسي كل يوم، برقمه وراويه.' },
    wird: { name: 'وِردي اليوم', desc: 'حفظك ومراجعتك اليوم، وتقدّم خطتك.' },
    khatma: { name: 'ختمتي', desc: 'ورد الختمة اليوم، وكم مضى منها.' },
    fasting: { name: 'أيام الصيام', desc: 'الأيام القادمة في تقويم الصيام، بحكم كل يوم.' },
    shareAjr: { name: 'شاركهم الأجر', desc: 'شارك تطبيق مسلم ومحتواه مع من تحب.' },
    links: { name: 'اختصارات', desc: 'القبلة، ودروس الصلاة والوضوء، والقرآن، واسأل، بلمسة.' },
  },
  lastReading: 'آخر قراءة {t}',
  fastingNext: 'الأيام القادمة',
  fastingNone: 'لا يوم معلَّم في الشهر القادم',
  hifz: 'الحفظ',
  noPlan: 'اصنع خطة حفظك في التطبيق',
  noKhatma: 'ابدأ ختمتك في التطبيق',
}

const en: MoreStrings = {
  names: {
    day: { name: 'The day', desc: 'The Hijri and Gregorian date and the occasion, the weather, and the next prayer.' },
    qudsi: { name: 'Qudsi hadith of the day', desc: 'A qudsi hadith each day, with its number and narrator.' },
    wird: { name: 'My portion today', desc: 'Today’s memorisation and review, and how far your plan has come.' },
    khatma: { name: 'My khatma', desc: 'Today’s reading portion of your khatma, and how much is done.' },
    fasting: { name: 'Fasting days', desc: 'The coming days of the fasting calendar, with what each one is.' },
    shareAjr: { name: 'Share the reward', desc: 'Share the Muslim app and what it holds with those you love.' },
    links: { name: 'Shortcuts', desc: 'The qibla, the prayer and ablution lessons, the Quran and Ask, in one tap.' },
  },
  lastReading: 'Last reading {t}',
  fastingNext: 'Coming days',
  fastingNone: 'No marked day in the coming month',
  hifz: 'Memorised',
  noPlan: 'Make your memorisation plan in the app',
  noKhatma: 'Start your khatma in the app',
}

const ur: MoreStrings = {
  names: {
    day: { name: 'آج کا دن', desc: 'ہجری اور عیسوی تاریخ، خاص موقع، موسم، اور اگلی نماز۔' },
    qudsi: { name: 'آج کی حدیثِ قدسی', desc: 'ہر دن ایک حدیثِ قدسی، اس کے نمبر اور راوی کے ساتھ۔' },
    wird: { name: 'آج کا میرا ورد', desc: 'آج کا حفظ اور مرور، اور آپ کے منصوبے میں پیش رفت۔' },
    khatma: { name: 'میرا ختم', desc: 'آج کا آپ کے ختم کا حصہ، اور کتنا مکمل ہوا۔' },
    fasting: { name: 'روزوں کے دن', desc: 'آنے والے روزوں کے دن، اور ہر دن کا حکم۔' },
    shareAjr: { name: 'انہیں بھی اجر میں شریک کریں', desc: 'مسلم ایپ اور اس کا مواد اپنے پیاروں کے ساتھ شیئر کریں۔' },
    links: { name: 'شارٹ کٹس', desc: 'قبلہ، نماز اور وضو کے اسباق، قرآن، اور پوچھیں، ایک ٹیپ میں۔' },
  },
  lastReading: 'آخری قراءت {t}',
  fastingNext: 'آنے والے دن',
  fastingNone: 'اگلے مہینے میں کوئی نشان زدہ دن نہیں',
  hifz: 'حفظ',
  noPlan: 'ایپ میں اپنا حفظ کا منصوبہ بنائیں',
  noKhatma: 'ایپ میں اپنا ختم شروع کریں',
}

const id: MoreStrings = {
  names: {
    day: { name: 'Hari ini', desc: 'Tanggal Hijriah dan Masehi, momen istimewa, cuaca, dan salat berikutnya.' },
    qudsi: { name: 'Hadis qudsi hari ini', desc: 'Satu hadis qudsi setiap hari, dengan nomor dan perawinya.' },
    wird: { name: 'Wirid saya hari ini', desc: 'Hafalan dan murajaah hari ini, dan sejauh mana rencana Anda berjalan.' },
    khatma: { name: 'Khatam saya', desc: 'Bagian bacaan khatam Anda hari ini, dan seberapa banyak yang sudah selesai.' },
    fasting: { name: 'Hari-hari puasa', desc: 'Hari-hari mendatang dalam kalender puasa, dengan keterangan setiap harinya.' },
    shareAjr: { name: 'Ajak mereka meraih pahala', desc: 'Bagikan aplikasi Muslim dan isinya kepada orang-orang yang Anda cintai.' },
    links: { name: 'Pintasan', desc: 'Kiblat, pelajaran salat dan wudu, Al-Qur’an, dan Tanya, dalam satu sentuhan.' },
  },
  lastReading: 'Bacaan terakhir {t}',
  fastingNext: 'Hari-hari mendatang',
  fastingNone: 'Tidak ada hari bertanda di bulan mendatang',
  hifz: 'Hafalan',
  noPlan: 'Buat rencana hafalan Anda di aplikasi',
  noKhatma: 'Mulai khatam Anda di aplikasi',
}

const ms: MoreStrings = {
  names: {
    day: { name: 'Hari ini', desc: 'Tarikh Hijrah dan Masihi, peristiwa, cuaca dan solat seterusnya.' },
    qudsi: { name: 'Hadis qudsi hari ini', desc: 'Satu hadis qudsi setiap hari, dengan nombor dan perawinya.' },
    wird: { name: 'Wirid saya hari ini', desc: 'Hafazan dan ulang kaji hari ini, dan sejauh mana pelan anda.' },
    khatma: { name: 'Khatam saya', desc: 'Bahagian bacaan khatam anda hari ini, dan berapa banyak yang telah siap.' },
    fasting: { name: 'Hari puasa', desc: 'Hari-hari akan datang dalam kalendar puasa, dengan keterangan setiap hari.' },
    shareAjr: { name: 'Ajak mereka meraih pahala', desc: 'Kongsikan aplikasi Muslim dan kandungannya kepada orang yang anda sayangi.' },
    links: { name: 'Pintasan', desc: 'Kiblat, pelajaran solat dan wuduk, Al-Quran dan Tanya, dalam satu sentuhan.' },
  },
  lastReading: 'Bacaan terakhir {t}',
  fastingNext: 'Hari-hari akan datang',
  fastingNone: 'Tiada hari bertanda dalam bulan akan datang',
  hifz: 'Hafazan',
  noPlan: 'Buat pelan hafazan anda dalam aplikasi',
  noKhatma: 'Mula khatam anda dalam aplikasi',
}

const tr: MoreStrings = {
  names: {
    day: { name: 'Bugün', desc: 'Hicri ve miladi tarih, özel gün, hava durumu ve sonraki namaz.' },
    qudsi: { name: 'Günün kutsî hadisi', desc: 'Her gün bir kutsî hadis, numarası ve râvisiyle.' },
    wird: { name: 'Bugünkü virdim', desc: 'Bugünkü ezber ve tekrar, planınızın ne kadar ilerlediği.' },
    khatma: { name: 'Hatmim', desc: 'Hatminizin bugünkü okuma bölümü ve ne kadarının tamamlandığı.' },
    fasting: { name: 'Oruç günleri', desc: 'Oruç takvimindeki yaklaşan günler, her birinin hükmüyle.' },
    shareAjr: { name: 'Onları da sevaba ortak et', desc: 'Muslim uygulamasını ve içeriğini sevdiklerinizle paylaşın.' },
    links: { name: 'Kısayollar', desc: 'Kıble, namaz ve abdest dersleri, Kur’an ve Sor, tek dokunuşla.' },
  },
  lastReading: 'Son okuma {t}',
  fastingNext: 'Yaklaşan günler',
  fastingNone: 'Gelecek ay işaretli bir gün yok',
  hifz: 'Ezber',
  noPlan: 'Uygulamada ezber planınızı oluşturun',
  noKhatma: 'Uygulamada hatminizi başlatın',
}

const fr: MoreStrings = {
  names: {
    day: { name: 'Le jour', desc: 'Dates hégirienne et grégorienne, occasion, météo et prochaine prière.' },
    qudsi: { name: 'Hadith qudsi du jour', desc: 'Un hadith qudsi chaque jour, avec son numéro et son rapporteur.' },
    wird: { name: 'Mon wird du jour', desc: 'Mémorisation et révision du jour, et où en est votre plan.' },
    khatma: { name: 'Ma khatma', desc: 'La portion de lecture du jour de votre khatma, et ce qui est accompli.' },
    fasting: { name: 'Jours de jeûne', desc: 'Les prochains jours du calendrier du jeûne, avec le statut de chaque jour.' },
    shareAjr: { name: 'Partagez la récompense', desc: 'Partagez l’application Muslim et son contenu avec vos proches.' },
    links: { name: 'Raccourcis', desc: 'La qibla, les leçons de prière et d’ablutions, le Coran et Demander, en un geste.' },
  },
  lastReading: 'Dernière lecture {t}',
  fastingNext: 'Jours à venir',
  fastingNone: 'Aucun jour marqué le mois prochain',
  hifz: 'Mémorisation',
  noPlan: 'Créez votre plan de mémorisation dans l’application',
  noKhatma: 'Commencez votre khatma dans l’application',
}

const es: MoreStrings = {
  names: {
    day: { name: 'El día', desc: 'Fecha hégira y gregoriana, ocasión, tiempo y la próxima oración.' },
    qudsi: { name: 'Hadiz qudsi del día', desc: 'Un hadiz qudsi cada día, con su número y su narrador.' },
    wird: { name: 'Mi wird de hoy', desc: 'Memorización y repaso de hoy, y cuánto avanza tu plan.' },
    khatma: { name: 'Mi jatma', desc: 'La porción de lectura de hoy de tu jatma, y cuánto se ha completado.' },
    fasting: { name: 'Días de ayuno', desc: 'Los próximos días del calendario de ayuno, con el estado de cada día.' },
    shareAjr: { name: 'Comparte la recompensa', desc: 'Comparte la aplicación Muslim y su contenido con tus seres queridos.' },
    links: { name: 'Accesos directos', desc: 'La qibla, las lecciones de oración y ablución, el Corán y Preguntar, en un toque.' },
  },
  lastReading: 'Última lectura {t}',
  fastingNext: 'Próximos días',
  fastingNone: 'No hay ningún día marcado el próximo mes',
  hifz: 'Memorizado',
  noPlan: 'Crea tu plan de memorización en la aplicación',
  noKhatma: 'Empieza tu jatma en la aplicación',
}

const bn: MoreStrings = {
  names: {
    day: { name: 'আজ', desc: 'হিজরি ও খ্রিস্টীয় তারিখ, উপলক্ষ, আবহাওয়া এবং পরবর্তী নামাজ।' },
    qudsi: { name: 'আজকের হাদীসে কুদসী', desc: 'প্রতিদিন একটি হাদীসে কুদসী, তার নম্বর ও বর্ণনাকারীসহ।' },
    wird: { name: 'আজকের আমার ওয়ির্দ', desc: 'আজকের হিফয ও মুরাজা‘আ, এবং আপনার পরিকল্পনা কতদূর এগোল।' },
    khatma: { name: 'আমার খতম', desc: 'আপনার খতমের আজকের পাঠের অংশ, এবং কতটুকু সম্পন্ন হলো।' },
    fasting: { name: 'রোজার দিন', desc: 'রোজার ক্যালেন্ডারের আগামী দিনগুলো, প্রতিটি দিনের বিধানসহ।' },
    shareAjr: { name: 'তাদেরও সওয়াবের অংশীদার করুন', desc: 'মুসলিম অ্যাপ ও এর বিষয়বস্তু আপনার প্রিয়জনদের সঙ্গে শেয়ার করুন।' },
    links: { name: 'শর্টকাট', desc: 'কিবলা, সালাত ও অজুর শিক্ষা, কুরআন ও জিজ্ঞাসা, এক ট্যাপে।' },
  },
  lastReading: 'সর্বশেষ পাঠ {t}',
  fastingNext: 'আগামী দিনগুলো',
  fastingNone: 'আগামী মাসে কোনো চিহ্নিত দিন নেই',
  hifz: 'হিফয',
  noPlan: 'অ্যাপে আপনার হিফযের পরিকল্পনা তৈরি করুন',
  noKhatma: 'অ্যাপে আপনার খতম শুরু করুন',
}

const hi: MoreStrings = {
  names: {
    day: { name: 'आज का दिन', desc: 'हिजरी और ईसवी तारीख़, मौक़ा, मौसम और अगली नमाज़।' },
    qudsi: { name: 'आज की हदीस-ए-क़ुदसी', desc: 'हर दिन एक हदीस-ए-क़ुदसी, उसके नंबर और रावी के साथ।' },
    wird: { name: 'आज का मेरा विर्द', desc: 'आज का हिफ़्ज़ और दोहराई, और आपकी योजना कितनी आगे बढ़ी।' },
    khatma: { name: 'मेरा ख़त्म', desc: 'आपके ख़त्म का आज का पाठ-भाग, और कितना पूरा हुआ।' },
    fasting: { name: 'रोज़ों के दिन', desc: 'रोज़ों के कैलेंडर के आने वाले दिन, हर एक का हुक्म।' },
    shareAjr: { name: 'उन्हें भी सवाब में शामिल करें', desc: 'मुस्लिम ऐप और उसकी सामग्री अपने प्रियजनों के साथ साझा करें।' },
    links: { name: 'शॉर्टकट', desc: 'क़िबला, नमाज़ और वुज़ू के सबक़, क़ुरआन और पूछें, एक टैप में।' },
  },
  lastReading: 'आख़िरी पढ़ाई {t}',
  fastingNext: 'आने वाले दिन',
  fastingNone: 'अगले महीने में कोई चिह्नित दिन नहीं',
  hifz: 'हिफ़्ज़',
  noPlan: 'ऐप में अपनी हिफ़्ज़ की योजना बनाएँ',
  noKhatma: 'ऐप में अपना ख़त्म शुरू करें',
}

export const MORE_STRINGS_TABLE_ID = 'web/src/native/widget-strings-131.ts#MORE_STRINGS'
/** Through `withPacks` (add-on 0072-add246 §5): the eight here, the 22 later languages in their packs, ko and om lg ln rn ak
 *  ff in their interface packs; the nine world languages whose interface is still English read English, never Arabic. */
export const MORE_STRINGS: Record<Lang, MoreStrings> = withPacks<MoreStrings>(MORE_STRINGS_TABLE_ID, { ar, en, ur, id, ms, tr, fr, es, bn, hi })

/** The words in a language: its own table, English for a language with none. */
export const moreStrings = (lang: Lang): MoreStrings => MORE_STRINGS[lang] ?? en
