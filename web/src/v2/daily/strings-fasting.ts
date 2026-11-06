// The fasting calendar's words (add-on 0072-add156 §2): the three marks, the «غدًا» line and the evidence sheet, in the
// ten languages; Arabic and English reviewed, the other eight machine translation like the rest of the interface. Never
// an order or blame: «يُستحب» or «لا يُصام», never «صُم». No sacred text here: each day's hadith comes from
// data/fasting-days.json (HadeethEnc, as received), and its heading reuses the calendar's own names (TODAY.events) where
// it has one. No digits: numbers are Intl's.
import type { Lang } from '../../../../shared/api'
import { withPacks } from '../../i18n/pack-core'

export type FastNameKey =
  | 'mon'
  | 'thu'
  | 'fri'
  | 'white_days'
  | 'arafah'
  | 'dhul_hijjah_ten'
  | 'tasua'
  | 'ashura'
  | 'muharram'
  | 'six_shawwal'
  | 'shaban'
  | 'eid_fitr'
  | 'eid_adha'
  | 'tashreeq'
  | 'before1'
  | 'before2'
  | 'doubt'
  | 'ramadanFirst'
  | 'ramadanLast'
export type FastStatusKey = 'rec' | 'recSix' | 'recMore' | 'not' | 'notHabit' | 'single'

export type FastStrings = {
  /** Beside the three marks under the month. */
  legend: { recommended: string; not: string; single: string }
  /** What the day is, after its name in the «غدًا» line, and at the head of its sheet. */
  status: Record<FastStatusKey, string>
  /** The day as the «غدًا» line names it ({day}). */
  names: Record<FastNameKey, string>
  /** The sheet's headings the calendar has no name for. */
  heads: { before_ramadan: string; doubt: string; friday: string; sighting: string }
  /** «غدًا الاثنين: يُستحب صيامه»: {day} a name, {status} a status (or the sighting line on Ramadan's edges). */
  tomorrow: string
  sighting: string
  readWhole: string
  /** Read after the «غدًا» line by a screen reader. */
  opens: string
  /** The evening notice of a day not fasted (reminders.ts). */
  noticeTitle: string
  /** A reminder's own day line with the status after it: «غدًا الاثنين» + «يُستحب صيامه» (reminders.ts). */
  join: string
}

const ar: FastStrings = {
  legend: { recommended: 'يُستحب', not: 'لا يُصام', single: 'يُكره إفراده' },
  status: {
    rec: 'يُستحب صيامه',
    recSix: 'يُستحب صيام ستة أيام منه',
    recMore: 'يُستحب الإكثار من الصيام فيه',
    not: 'لا يُصام',
    notHabit: 'لا يُصام إلا لمن وافق صومًا اعتاده',
    single: 'يُكره إفراده بالصيام، إلا مع يوم قبله أو بعده',
  },
  names: {
    mon: 'الاثنين',
    thu: 'الخميس',
    fri: 'الجمعة',
    white_days: 'من الأيام البيض',
    arafah: 'يوم عرفة',
    dhul_hijjah_ten: 'من عشر ذي الحجة',
    tasua: 'تاسوعاء',
    ashura: 'عاشوراء',
    muharram: 'من شهر الله المحرم',
    six_shawwal: 'من شوال',
    shaban: 'من شعبان',
    eid_fitr: 'عيد الفطر',
    eid_adha: 'عيد الأضحى',
    tashreeq: 'من أيام التشريق',
    before1: 'قبل رمضان بيوم',
    before2: 'قبل رمضان بيومين',
    doubt: 'الثلاثون من شعبان',
    ramadanFirst: 'أول رمضان',
    ramadanLast: 'آخر رمضان',
  },
  heads: { before_ramadan: 'قبل رمضان بيوم أو يومين', doubt: 'يوم الشك', friday: 'يوم الجمعة', sighting: 'رؤية الهلال' },
  tomorrow: 'غدًا {day}: {status}',
  sighting: 'بحسب التقويم، والعبرة بإعلان الرؤية',
  readWhole: 'اقرأ الحديث كاملًا',
  opens: 'يفتح دليله',
  noticeTitle: 'تقويم الصيام',
  join: '{line}: {status}',
}

const en: FastStrings = {
  legend: { recommended: 'Recommended', not: 'Not fasted', single: 'Not alone' },
  status: {
    rec: 'fasting it is recommended',
    recSix: 'fasting six of its days is recommended',
    recMore: 'fasting much in it is recommended',
    not: 'it is not a day of fasting',
    notHabit: 'it is not fasted, except by one whose habitual fast falls on it',
    single: 'fasting it alone is disliked, except with a day before or after it',
  },
  names: {
    mon: 'Monday',
    thu: 'Thursday',
    fri: 'Friday',
    white_days: 'one of the White Days',
    arafah: 'the Day of Arafah',
    dhul_hijjah_ten: 'one of the ten days of Dhul-Hijjah',
    tasua: 'Tasu‘a',
    ashura: '‘Ashura',
    muharram: 'a day of Allah’s month of Muharram',
    six_shawwal: 'a day of Shawwal',
    shaban: 'a day of Sha‘ban',
    eid_fitr: 'Eid al-Fitr',
    eid_adha: 'Eid al-Adha',
    tashreeq: 'one of the days of Tashreeq',
    before1: 'the day before Ramadan',
    before2: 'two days before Ramadan',
    doubt: 'the thirtieth of Sha‘ban',
    ramadanFirst: 'the first day of Ramadan',
    ramadanLast: 'the last day of Ramadan',
  },
  heads: { before_ramadan: 'A day or two before Ramadan', doubt: 'The day of doubt', friday: 'Friday', sighting: 'Sighting the new moon' },
  tomorrow: 'Tomorrow is {day}: {status}',
  sighting: 'by the calendar; the sighting’s announcement is what counts',
  readWhole: 'Read the whole hadith',
  opens: 'Opens its evidence',
  noticeTitle: 'Fasting calendar',
  join: '{line}: {status}',
}

const ur: FastStrings = {
  legend: { recommended: 'مستحب', not: 'روزہ نہیں', single: 'اکیلے مکروہ' },
  status: {
    rec: 'اس کا روزہ مستحب ہے',
    recSix: 'اس کے چھ دنوں کے روزے مستحب ہیں',
    recMore: 'اس میں کثرت سے روزے رکھنا مستحب ہے',
    not: 'اس دن روزہ نہیں رکھا جاتا',
    notHabit: 'اس دن روزہ نہیں رکھا جاتا، سوائے اس کے جس کا معمول کا روزہ اس دن آ جائے',
    single: 'صرف اسی دن کا روزہ مکروہ ہے، سوائے اس کے کہ ایک دن پہلے یا بعد بھی رکھا جائے',
  },
  names: {
    mon: 'پیر',
    thu: 'جمعرات',
    fri: 'جمعہ',
    white_days: 'ایامِ بیض کا ایک دن',
    arafah: 'یومِ عرفہ',
    dhul_hijjah_ten: 'ذو الحجہ کے دس دنوں میں سے ایک',
    tasua: 'تاسوعاء',
    ashura: 'عاشوراء',
    muharram: 'اللہ کے مہینے محرم کا ایک دن',
    six_shawwal: 'شوال کا ایک دن',
    shaban: 'شعبان کا ایک دن',
    eid_fitr: 'عید الفطر',
    eid_adha: 'عید الاضحیٰ',
    tashreeq: 'ایامِ تشریق میں سے ایک',
    before1: 'رمضان سے ایک دن پہلے',
    before2: 'رمضان سے دو دن پہلے',
    doubt: 'شعبان کی تیس تاریخ',
    ramadanFirst: 'رمضان کا پہلا دن',
    ramadanLast: 'رمضان کا آخری دن',
  },
  heads: { before_ramadan: 'رمضان سے ایک یا دو دن پہلے', doubt: 'یومِ شک', friday: 'جمعہ کا دن', sighting: 'چاند دیکھنا' },
  tomorrow: 'کل {day} ہے: {status}',
  sighting: 'کیلنڈر کے مطابق؛ چاند دیکھنے کا اعلان معتبر ہے',
  readWhole: 'پوری حدیث پڑھیں',
  opens: 'اس کی دلیل کھلتی ہے',
  noticeTitle: 'روزوں کا کیلنڈر',
  join: '{line}: {status}',
}

const id: FastStrings = {
  legend: { recommended: 'Dianjurkan', not: 'Tidak berpuasa', single: 'Jangan sendirian' },
  status: {
    rec: 'dianjurkan berpuasa',
    recSix: 'dianjurkan berpuasa enam hari darinya',
    recMore: 'dianjurkan memperbanyak puasa di dalamnya',
    not: 'bukan hari untuk berpuasa',
    notHabit: 'bukan hari untuk berpuasa, kecuali bagi yang bertepatan dengan puasa kebiasaannya',
    single: 'makruh berpuasa pada hari itu saja, kecuali bersama sehari sebelum atau sesudahnya',
  },
  names: {
    mon: 'Senin',
    thu: 'Kamis',
    fri: 'Jumat',
    white_days: 'salah satu Ayyamul bidh',
    arafah: 'hari Arafah',
    dhul_hijjah_ten: 'salah satu dari sepuluh hari Zulhijah',
    tasua: 'Tasu‘a',
    ashura: '‘Asyura',
    muharram: 'hari di bulan Allah, Muharam',
    six_shawwal: 'hari di bulan Syawal',
    shaban: 'hari di bulan Syakban',
    eid_fitr: 'Idulfitri',
    eid_adha: 'Iduladha',
    tashreeq: 'salah satu hari Tasyrik',
    before1: 'sehari sebelum Ramadan',
    before2: 'dua hari sebelum Ramadan',
    doubt: 'tanggal tiga puluh Syakban',
    ramadanFirst: 'hari pertama Ramadan',
    ramadanLast: 'hari terakhir Ramadan',
  },
  heads: { before_ramadan: 'Sehari atau dua hari sebelum Ramadan', doubt: 'Hari syak', friday: 'Hari Jumat', sighting: 'Melihat hilal' },
  tomorrow: 'Besok {day}: {status}',
  sighting: 'menurut kalender; yang berlaku adalah pengumuman rukyat',
  readWhole: 'Baca hadis selengkapnya',
  opens: 'Membuka dalilnya',
  noticeTitle: 'Kalender puasa',
  join: '{line}: {status}',
}

const ms: FastStrings = {
  legend: { recommended: 'Disunatkan', not: 'Tidak berpuasa', single: 'Jangan bersendirian' },
  status: {
    rec: 'disunatkan berpuasa',
    recSix: 'disunatkan berpuasa enam hari daripadanya',
    recMore: 'disunatkan memperbanyak puasa padanya',
    not: 'bukan hari untuk berpuasa',
    notHabit: 'bukan hari untuk berpuasa, kecuali bagi yang bertepatan dengan puasa kebiasaannya',
    single: 'makruh berpuasa pada hari itu sahaja, kecuali bersama sehari sebelum atau selepasnya',
  },
  names: {
    mon: 'Isnin',
    thu: 'Khamis',
    fri: 'Jumaat',
    white_days: 'salah satu hari putih',
    arafah: 'hari Arafah',
    dhul_hijjah_ten: 'salah satu daripada sepuluh hari Zulhijjah',
    tasua: 'Tasu‘a',
    ashura: '‘Asyura',
    muharram: 'hari dalam bulan Allah, Muharam',
    six_shawwal: 'hari dalam bulan Syawal',
    shaban: 'hari dalam bulan Syaaban',
    eid_fitr: 'Aidilfitri',
    eid_adha: 'Aidiladha',
    tashreeq: 'salah satu hari Tasyrik',
    before1: 'sehari sebelum Ramadan',
    before2: 'dua hari sebelum Ramadan',
    doubt: 'tiga puluh Syaaban',
    ramadanFirst: 'hari pertama Ramadan',
    ramadanLast: 'hari terakhir Ramadan',
  },
  heads: { before_ramadan: 'Sehari atau dua hari sebelum Ramadan', doubt: 'Hari syak', friday: 'Hari Jumaat', sighting: 'Melihat anak bulan' },
  tomorrow: 'Esok {day}: {status}',
  sighting: 'mengikut kalendar; yang diambil kira ialah pengumuman rukyah',
  readWhole: 'Baca hadis sepenuhnya',
  opens: 'Membuka dalilnya',
  noticeTitle: 'Kalendar puasa',
  join: '{line}: {status}',
}

const tr: FastStrings = {
  legend: { recommended: 'Müstehap', not: 'Oruç tutulmaz', single: 'Tek başına değil' },
  status: {
    rec: 'orucu müstehaptır',
    recSix: 'altı gününde oruç tutmak müstehaptır',
    recMore: 'bu ayda çok oruç tutmak müstehaptır',
    not: 'oruç tutulmaz',
    notHabit: 'âdet edindiği oruca denk gelen dışında oruç tutulmaz',
    single: 'yalnız bu günü oruçla ayırmak mekruhtur, bir gün öncesi veya sonrasıyla birlikte olursa değil',
  },
  names: {
    mon: 'pazartesi',
    thu: 'perşembe',
    fri: 'cuma',
    white_days: 'eyyâm-ı bîd günlerinden biri',
    arafah: 'Arefe günü',
    dhul_hijjah_ten: 'Zilhicce’nin ilk on gününden biri',
    tasua: 'Tâsûâ',
    ashura: 'Âşûrâ',
    muharram: 'Allah’ın ayı Muharrem’den bir gün',
    six_shawwal: 'Şevval’den bir gün',
    shaban: 'Şaban’dan bir gün',
    eid_fitr: 'Ramazan Bayramı',
    eid_adha: 'Kurban Bayramı',
    tashreeq: 'teşrik günlerinden biri',
    before1: 'Ramazan’dan bir gün önce',
    before2: 'Ramazan’dan iki gün önce',
    doubt: 'Şaban’ın otuzuncu günü',
    ramadanFirst: 'Ramazan’ın ilk günü',
    ramadanLast: 'Ramazan’ın son günü',
  },
  heads: { before_ramadan: 'Ramazan’dan bir veya iki gün önce', doubt: 'Şek günü', friday: 'Cuma günü', sighting: 'Hilali görmek' },
  tomorrow: 'Yarın {day}: {status}',
  sighting: 'takvime göre; esas olan hilalin görüldüğü duyurusudur',
  readWhole: 'Hadisin tamamını oku',
  opens: 'Delilini açar',
  noticeTitle: 'Oruç takvimi',
  join: '{line}: {status}',
}

const fr: FastStrings = {
  legend: { recommended: 'Recommandé', not: 'Pas de jeûne', single: 'Pas seul' },
  status: {
    rec: 'jeûner ce jour est recommandé',
    recSix: 'jeûner six de ses jours est recommandé',
    recMore: 'jeûner beaucoup en ce mois est recommandé',
    not: 'ce n’est pas un jour de jeûne',
    notHabit: 'ce n’est pas un jour de jeûne, sauf pour qui y rencontre son jeûne habituel',
    single: 'jeûner ce jour seul est déconseillé, sauf avec un jour avant ou après',
  },
  names: {
    mon: 'lundi',
    thu: 'jeudi',
    fri: 'vendredi',
    white_days: 'l’un des jours blancs',
    arafah: 'le jour de ‘Arafa',
    dhul_hijjah_ten: 'l’un des dix jours de Dhou al-Hijja',
    tasua: 'Tassou‘a',
    ashura: '‘Achoura',
    muharram: 'un jour de Mouharram, le mois d’Allah',
    six_shawwal: 'un jour de Chawwal',
    shaban: 'un jour de Cha‘ban',
    eid_fitr: 'l’Aïd al-Fitr',
    eid_adha: 'l’Aïd al-Adha',
    tashreeq: 'l’un des jours de Tachriq',
    before1: 'la veille du Ramadan',
    before2: 'deux jours avant le Ramadan',
    doubt: 'le trentième jour de Cha‘ban',
    ramadanFirst: 'le premier jour du Ramadan',
    ramadanLast: 'le dernier jour du Ramadan',
  },
  heads: { before_ramadan: 'Un ou deux jours avant le Ramadan', doubt: 'Le jour du doute', friday: 'Le vendredi', sighting: 'L’observation du croissant' },
  tomorrow: 'Demain, {day} : {status}',
  sighting: 'selon le calendrier ; c’est l’annonce de l’observation qui fait foi',
  readWhole: 'Lire le hadith en entier',
  opens: 'Ouvre sa preuve',
  noticeTitle: 'Calendrier du jeûne',
  join: '{line} : {status}',
}

const es: FastStrings = {
  legend: { recommended: 'Recomendado', not: 'No se ayuna', single: 'No solo' },
  status: {
    rec: 'se recomienda ayunarlo',
    recSix: 'se recomienda ayunar seis de sus días',
    recMore: 'se recomienda ayunar mucho en él',
    not: 'no es día de ayuno',
    notHabit: 'no es día de ayuno, salvo para quien coincida con su ayuno habitual',
    single: 'ayunarlo solo es desaconsejable, salvo con un día antes o después',
  },
  names: {
    mon: 'lunes',
    thu: 'jueves',
    fri: 'viernes',
    white_days: 'uno de los días blancos',
    arafah: 'el día de Arafa',
    dhul_hijjah_ten: 'uno de los diez días de Dhul Hiyya',
    tasua: 'Tasu‘a',
    ashura: '‘Ashura',
    muharram: 'un día de Muharram, el mes de Allah',
    six_shawwal: 'un día de Shawwal',
    shaban: 'un día de Sha‘ban',
    eid_fitr: 'Eid al-Fitr',
    eid_adha: 'Eid al-Adha',
    tashreeq: 'uno de los días de Tashriq',
    before1: 'el día antes de Ramadán',
    before2: 'dos días antes de Ramadán',
    doubt: 'el trigésimo día de Sha‘ban',
    ramadanFirst: 'el primer día de Ramadán',
    ramadanLast: 'el último día de Ramadán',
  },
  heads: { before_ramadan: 'Uno o dos días antes de Ramadán', doubt: 'El día de la duda', friday: 'El viernes', sighting: 'El avistamiento de la luna nueva' },
  tomorrow: 'Mañana es {day}: {status}',
  sighting: 'según el calendario; vale el anuncio del avistamiento',
  readWhole: 'Leer el hadiz completo',
  opens: 'Abre su evidencia',
  noticeTitle: 'Calendario de ayuno',
  join: '{line}: {status}',
}

const bn: FastStrings = {
  legend: { recommended: 'মুস্তাহাব', not: 'রোজা নয়', single: 'একা নয়' },
  status: {
    rec: 'এ দিনের রোজা মুস্তাহাব',
    recSix: 'এর ছয় দিনের রোজা মুস্তাহাব',
    recMore: 'এ মাসে বেশি রোজা রাখা মুস্তাহাব',
    not: 'এ দিন রোজা রাখা হয় না',
    notHabit: 'এ দিন রোজা রাখা হয় না, তবে যার নিয়মিত রোজা এ দিনে পড়ে তার কথা আলাদা',
    single: 'শুধু এ দিনটি আলাদা করে রোজা রাখা মাকরূহ, তবে আগের বা পরের একদিন সহ হলে নয়',
  },
  names: {
    mon: 'সোমবার',
    thu: 'বৃহস্পতিবার',
    fri: 'জুমাবার',
    white_days: 'আইয়ামে বীযের একটি দিন',
    arafah: 'আরাফার দিন',
    dhul_hijjah_ten: 'যিলহজের দশ দিনের একটি',
    tasua: 'তাসুআ',
    ashura: 'আশুরা',
    muharram: 'আল্লাহর মাস মুহাররমের একটি দিন',
    six_shawwal: 'শাওয়ালের একটি দিন',
    shaban: 'শাবানের একটি দিন',
    eid_fitr: 'ঈদুল ফিতর',
    eid_adha: 'ঈদুল আযহা',
    tashreeq: 'তাশরীকের দিনগুলোর একটি',
    before1: 'রমজানের একদিন আগে',
    before2: 'রমজানের দুই দিন আগে',
    doubt: 'শাবানের ত্রিশ তারিখ',
    ramadanFirst: 'রমজানের প্রথম দিন',
    ramadanLast: 'রমজানের শেষ দিন',
  },
  heads: { before_ramadan: 'রমজানের এক বা দুই দিন আগে', doubt: 'সন্দেহের দিন', friday: 'জুমার দিন', sighting: 'চাঁদ দেখা' },
  tomorrow: 'আগামীকাল {day}: {status}',
  sighting: 'ক্যালেন্ডার অনুযায়ী; চাঁদ দেখার ঘোষণাই গ্রহণযোগ্য',
  readWhole: 'পুরো হাদীস পড়ুন',
  opens: 'এর দলিল খোলে',
  noticeTitle: 'রোজার ক্যালেন্ডার',
  join: '{line}: {status}',
}

const hi: FastStrings = {
  legend: { recommended: 'मुस्तहब', not: 'रोज़ा नहीं', single: 'अकेले नहीं' },
  status: {
    rec: 'इसका रोज़ा मुस्तहब है',
    recSix: 'इसके छह दिनों के रोज़े मुस्तहब हैं',
    recMore: 'इसमें अधिक रोज़े रखना मुस्तहब है',
    not: 'इस दिन रोज़ा नहीं रखा जाता',
    notHabit: 'इस दिन रोज़ा नहीं रखा जाता, सिवाय उसके जिसका नियमित रोज़ा इस दिन पड़े',
    single: 'केवल इसी दिन का रोज़ा मकरूह है, सिवाय इसके कि एक दिन पहले या बाद भी रखा जाए',
  },
  names: {
    mon: 'सोमवार',
    thu: 'गुरुवार',
    fri: 'जुमा',
    white_days: 'अय्यामे-बीज़ का एक दिन',
    arafah: 'अरफ़ा का दिन',
    dhul_hijjah_ten: 'ज़ुल-हिज्जा के दस दिनों में से एक',
    tasua: 'तासूआ',
    ashura: 'आशूरा',
    muharram: 'अल्लाह के महीने मुहर्रम का एक दिन',
    six_shawwal: 'शव्वाल का एक दिन',
    shaban: 'शाबान का एक दिन',
    eid_fitr: 'ईदुल-फ़ित्र',
    eid_adha: 'ईदुल-अज़हा',
    tashreeq: 'तशरीक़ के दिनों में से एक',
    before1: 'रमज़ान से एक दिन पहले',
    before2: 'रमज़ान से दो दिन पहले',
    doubt: 'शाबान की तीसवीं तारीख़',
    ramadanFirst: 'रमज़ान का पहला दिन',
    ramadanLast: 'रमज़ान का आख़िरी दिन',
  },
  heads: { before_ramadan: 'रमज़ान से एक या दो दिन पहले', doubt: 'शक का दिन', friday: 'जुमा का दिन', sighting: 'चाँद देखना' },
  tomorrow: 'कल {day} है: {status}',
  sighting: 'कैलेंडर के अनुसार; चाँद देखने की घोषणा मान्य है',
  readWhole: 'पूरी हदीस पढ़ें',
  opens: 'इसका प्रमाण खुलता है',
  noticeTitle: 'रोज़ों का कैलेंडर',
  join: '{line}: {status}',
}

export const FAST: Record<Lang, FastStrings> = withPacks<FastStrings>('web/src/v2/daily/strings-fasting.ts#FAST', { ar, en, ur, id, ms, tr, fr, es, bn, hi })
