// The labels of the luxury name card (add-on 0072-add11 §1). Arabic and English reviewed; the other eight are machine
// translations of the interface (CLAUDE.md §4). No sacred text and no scholar's words here: the name, the ayat, the
// hadiths, the tafsir and the quotes come from the data, the readings from the server. The section titles are Talal's
// words in Arabic. Outside Arabic (add-on 0071-add5 §2.3) the quotes and the readings stay Arabic under a line in the
// reader's language that says so.
import type { Lang } from '../../../../../shared/api'
import { withPacks } from '../../../i18n/pack-core'

export type NameCardStrings = {
  /** The header's first words on the name of the Riyadh day. */
  today: string
  /** The line under «هو الله» (add-on 0072-add169 §5). */
  sub: string
  /** On another name's page: no date. */
  other: string
  /** «{n} من {count}» */
  ofCount: string
  /** For screen readers: the card and its name. */
  cardLabel: string
  evidence: string
  meaning: string
  salaf: string
  heart: string
  dua: string
  tafsir: string
  /** The home card: the rest of the sections in place. */
  readMore: string
  /** Above an Arabic quote outside Arabic. */
  quoteInArabic: string
  /** Outside Arabic, on the home card: the link to the name's page, where the scholars' Arabic words are (add-on
   *  0072-add177 §2). */
  sharhInArabic: string
  /** Over the HadeethEnc hadith on the name's meaning, first in «معنى الاسم» (add-on 0072-add16 §4). */
  meaningSunnah: string
  share: string
  /** For screen readers: «شارك» with the name. */
  shareLabel: string
  /** The footer's navigation, for screen readers. */
  navLabel: string
  /** Add-on 0072-add158 §1.4: over al-Saʿdi's words that pair المعطي and المانع, on each of the two cards («يقرنهما
   *  السعدي», Talal's words). */
  pairedBy: string
  /** Under them: the link to the other name's card, {name} its Arabic name. */
  pairOpen: string
  /** Beside HadeethEnc's English translation of a kept Arabic hadith run (decision 135 (ب), add-on 0072-add178 §3.4). */
  sharhEnglish: string
  /** After a human ayah or hadith in the translation of a name's explanation: {who} the translator or the source. */
  sharhBy: string
}

const ar: NameCardStrings = {
  today: 'هو الله',
  sub: 'اسمٌ من أسمائه الحسنى كل يوم',
  other: 'اسم من أسماء الله',
  ofCount: '{n} من {count}',
  cardLabel: 'هو الله: {name}',
  evidence: 'الدليل',
  meaning: 'معنى الاسم عند العلماء',
  salaf: 'من أقوال السلف في الاسم',
  heart: 'أثره في قلبك',
  dua: 'ادعُ الله به',
  tafsir: 'تفسير الآية',
  readMore: 'أكمل القراءة',
  quoteInArabic: 'النص بالعربية كما في مصدره',
  sharhInArabic: 'الشرح بالعربية',
  meaningSunnah: 'من السنة في معنى الاسم',
  share: 'شارك',
  shareLabel: 'شارك «{name}»',
  navLabel: 'أسماء الله',
  pairedBy: 'يقرنهما السعدي',
  pairOpen: 'انتقل إلى «{name}»',
  sharhEnglish: 'الترجمة الإنجليزية (HadeethEnc)',
  sharhBy: 'ترجمة: {who}',
}

const en: NameCardStrings = {
  today: 'He is Allah',
  sub: 'One of His Most Beautiful Names, every day',
  other: 'A Name of Allah',
  ofCount: '{n} of {count}',
  cardLabel: 'He is Allah: {name}',
  evidence: 'The evidence',
  meaning: 'The meaning of the name according to the scholars',
  salaf: 'From the sayings of the Salaf on the name',
  heart: 'Its effect on your heart',
  dua: 'Call upon Allah by it',
  tafsir: 'Tafsir of the ayah',
  readMore: 'Continue reading',
  quoteInArabic: 'The text is in Arabic, as in its source',
  sharhInArabic: 'The explanation in Arabic',
  meaningSunnah: 'From the Sunnah on the meaning of the name',
  share: 'Share',
  shareLabel: 'Share «{name}»',
  navLabel: 'The Names of Allah',
  pairedBy: 'Al-Saʿdi pairs the two names',
  pairOpen: 'Go to «{name}»',
  sharhEnglish: 'English translation (HadeethEnc)',
  sharhBy: 'Translation: {who}',
}

const ur: NameCardStrings = {
  today: 'وہی اللہ ہے',
  sub: 'اس کے اسمائے حسنیٰ میں سے ایک نام، ہر روز',
  other: 'اللہ کے ناموں میں سے ایک نام',
  ofCount: '{count} میں سے {n}',
  cardLabel: 'وہی اللہ ہے: {name}',
  evidence: 'دلیل',
  meaning: 'علما کے نزدیک اس نام کا معنی',
  salaf: 'اس نام کے بارے میں سلف کے اقوال سے',
  heart: 'آپ کے دل پر اس کا اثر',
  dua: 'اس نام سے اللہ کو پکاریں',
  tafsir: 'آیت کی تفسیر',
  readMore: 'مزید پڑھیں',
  quoteInArabic: 'متن عربی میں ہے، جیسا کہ اس کے ماخذ میں',
  sharhInArabic: 'شرح عربی میں',
  meaningSunnah: 'نام کے معنی میں سنت سے',
  share: 'شیئر کریں',
  shareLabel: '«{name}» شیئر کریں',
  navLabel: 'اللہ کے نام',
  pairedBy: 'السعدی ان دونوں ناموں کو ساتھ ذکر کرتے ہیں',
  pairOpen: '«{name}» پر جائیں',
  sharhEnglish: 'انگریزی ترجمہ (HadeethEnc)',
  sharhBy: 'ترجمہ: {who}',
}

const id: NameCardStrings = {
  today: 'Dialah Allah',
  sub: 'Satu dari nama-nama-Nya yang indah, setiap hari',
  other: 'Salah Satu Nama Allah',
  ofCount: '{n} dari {count}',
  cardLabel: 'Dialah Allah: {name}',
  evidence: 'Dalil',
  meaning: 'Makna nama ini menurut para ulama',
  salaf: 'Dari perkataan Salaf tentang nama ini',
  heart: 'Pengaruhnya di hati Anda',
  dua: 'Berdoalah kepada Allah dengannya',
  tafsir: 'Tafsir ayat',
  readMore: 'Lanjutkan membaca',
  quoteInArabic: 'Teks ini berbahasa Arab, sebagaimana dalam sumbernya',
  sharhInArabic: 'Penjelasan dalam bahasa Arab',
  meaningSunnah: 'Dari Sunnah tentang makna nama ini',
  share: 'Bagikan',
  shareLabel: 'Bagikan «{name}»',
  navLabel: 'Nama-nama Allah',
  pairedBy: 'As-Saʿdi menyebut kedua nama ini bersamaan',
  pairOpen: 'Buka «{name}»',
  sharhEnglish: 'Terjemahan Inggris (HadeethEnc)',
  sharhBy: 'Terjemahan: {who}',
}

const ms: NameCardStrings = {
  today: 'Dia lah Allah',
  sub: 'Satu daripada nama-nama-Nya yang sebaik-baiknya, setiap hari',
  other: 'Salah Satu Nama Allah',
  ofCount: '{n} daripada {count}',
  cardLabel: 'Dia lah Allah: {name}',
  evidence: 'Dalil',
  meaning: 'Makna nama ini menurut para ulama',
  salaf: 'Daripada kata-kata Salaf tentang nama ini',
  heart: 'Kesannya dalam hati anda',
  dua: 'Berdoalah kepada Allah dengannya',
  tafsir: 'Tafsir ayat',
  readMore: 'Teruskan membaca',
  quoteInArabic: 'Teks ini dalam bahasa Arab, seperti dalam sumbernya',
  sharhInArabic: 'Penjelasan dalam bahasa Arab',
  meaningSunnah: 'Daripada Sunnah tentang makna nama ini',
  share: 'Kongsi',
  shareLabel: 'Kongsi «{name}»',
  navLabel: 'Nama-nama Allah',
  pairedBy: 'As-Saʿdi menyebut kedua-dua nama ini bersama',
  pairOpen: 'Pergi ke «{name}»',
  sharhEnglish: 'Terjemahan Inggeris (HadeethEnc)',
  sharhBy: 'Terjemahan: {who}',
}

const tr: NameCardStrings = {
  today: 'O Allah’tır',
  sub: 'Her gün O’nun en güzel isimlerinden biri',
  other: 'Allah’ın İsimlerinden Biri',
  ofCount: '{count} isimden {n}.',
  cardLabel: 'O Allah’tır: {name}',
  evidence: 'Delil',
  meaning: 'Âlimlere göre ismin anlamı',
  salaf: 'Selefin bu isimle ilgili sözlerinden',
  heart: 'Kalbinizdeki etkisi',
  dua: 'Allah’a bu isimle dua edin',
  tafsir: 'Ayetin tefsiri',
  readMore: 'Okumaya devam et',
  quoteInArabic: 'Metin, kaynağındaki gibi Arapçadır',
  sharhInArabic: 'Arapça açıklama',
  meaningSunnah: 'İsmin anlamına dair Sünnetten',
  share: 'Paylaş',
  shareLabel: '«{name}» paylaş',
  navLabel: 'Allah’ın isimleri',
  pairedBy: 'Sa‘dî bu iki ismi birlikte zikreder',
  pairOpen: '«{name}» ismine git',
  sharhEnglish: 'İngilizce çeviri (HadeethEnc)',
  sharhBy: 'Çeviri: {who}',
}

const fr: NameCardStrings = {
  today: 'هو الله (Huwa Allāh)',
  sub: 'Chaque jour, l’un de Ses noms les plus sublimes',
  other: 'Un des noms d’Allah',
  ofCount: '{n} sur {count}',
  cardLabel: 'هو الله (Huwa Allāh) : {name}',
  evidence: 'La preuve',
  meaning: 'Le sens du nom selon les savants',
  salaf: 'Des paroles des Salaf sur ce nom',
  heart: 'Son effet sur votre cœur',
  dua: 'Invoquez Allah par ce nom',
  tafsir: 'Tafsir du verset',
  readMore: 'Continuer la lecture',
  quoteInArabic: 'Le texte est en arabe, tel que dans sa source',
  sharhInArabic: 'L’explication en arabe',
  meaningSunnah: 'De la Sunna sur le sens du nom',
  share: 'Partager',
  shareLabel: 'Partager «{name}»',
  navLabel: 'Les noms d’Allah',
  pairedBy: 'As-Saʿdi associe ces deux noms',
  pairOpen: 'Aller à «{name}»',
  sharhEnglish: 'Traduction anglaise (HadeethEnc)',
  sharhBy: 'Traduction : {who}',
}

const es: NameCardStrings = {
  today: 'Él es Al-lah',
  sub: 'Cada día, uno de Sus nombres más sublimes',
  other: 'Uno de los nombres de Al-lah',
  ofCount: '{n} de {count}',
  cardLabel: 'Él es Al-lah: {name}',
  evidence: 'La prueba',
  meaning: 'El significado del nombre según los sabios',
  salaf: 'De los dichos de los Salaf sobre el nombre',
  heart: 'Su efecto en tu corazón',
  dua: 'Invoca a Al-lah con él',
  tafsir: 'Tafsir de la aleya',
  readMore: 'Seguir leyendo',
  quoteInArabic: 'El texto está en árabe, como en su fuente',
  sharhInArabic: 'La explicación en árabe',
  meaningSunnah: 'De la Sunna sobre el significado del nombre',
  share: 'Compartir',
  shareLabel: 'Compartir «{name}»',
  navLabel: 'Los nombres de Al-lah',
  pairedBy: 'As-Saʿdi une estos dos nombres',
  pairOpen: 'Ir a «{name}»',
  sharhEnglish: 'Traducción al inglés (HadeethEnc)',
  sharhBy: 'Traducción: {who}',
}

const bn: NameCardStrings = {
  today: 'তিনিই আল্লাহ তা’আলা',
  sub: 'প্রতিদিন তাঁর উত্তম নামসমূহের একটি',
  other: 'আল্লাহর নামসমূহের একটি',
  ofCount: '{count}টির মধ্যে {n}',
  cardLabel: 'তিনিই আল্লাহ তা’আলা: {name}',
  evidence: 'দলিল',
  meaning: 'আলেমদের মতে নামটির অর্থ',
  salaf: 'এই নাম সম্পর্কে সালাফের উক্তি থেকে',
  heart: 'আপনার হৃদয়ে এর প্রভাব',
  dua: 'এই নামে আল্লাহকে ডাকুন',
  tafsir: 'আয়াতের তাফসীর',
  readMore: 'আরও পড়ুন',
  quoteInArabic: 'পাঠটি আরবিতে, যেমন তার উৎসে আছে',
  sharhInArabic: 'আরবিতে ব্যাখ্যা',
  meaningSunnah: 'নামটির অর্থ বিষয়ে সুন্নাহ থেকে',
  share: 'শেয়ার করুন',
  shareLabel: '«{name}» শেয়ার করুন',
  navLabel: 'আল্লাহর নামসমূহ',
  pairedBy: 'সা‘দী এ দুটি নাম একসঙ্গে উল্লেখ করেন',
  pairOpen: '«{name}»-এ যান',
  sharhEnglish: 'ইংরেজি অনুবাদ (HadeethEnc)',
  sharhBy: 'অনুবাদ: {who}',
}

const hi: NameCardStrings = {
  today: 'वह अल्लाह ही है',
  sub: 'हर दिन उसके अच्छे नामों में से एक नाम',
  other: 'अल्लाह के नामों में से एक नाम',
  ofCount: '{count} में से {n}',
  cardLabel: 'वह अल्लाह ही है: {name}',
  evidence: 'दलील',
  meaning: 'उलमा के अनुसार नाम का अर्थ',
  salaf: 'इस नाम के बारे में सलफ़ के कथनों से',
  heart: 'आपके दिल पर इसका असर',
  dua: 'इस नाम से अल्लाह को पुकारें',
  tafsir: 'आयत की तफ़सीर',
  readMore: 'आगे पढ़ें',
  quoteInArabic: 'पाठ अरबी में है, जैसा उसके स्रोत में है',
  sharhInArabic: 'अरबी में व्याख्या',
  meaningSunnah: 'नाम के अर्थ के बारे में सुन्नत से',
  share: 'शेयर करें',
  shareLabel: '«{name}» शेयर करें',
  navLabel: 'अल्लाह के नाम',
  pairedBy: 'अस-सादी इन दोनों नामों को एक साथ ज़िक्र करते हैं',
  pairOpen: '«{name}» पर जाएँ',
  sharhEnglish: 'अंग्रेज़ी अनुवाद (HadeethEnc)',
  sharhBy: 'अनुवाद: {who}',
}

export const NAME_CARD: Record<Lang, NameCardStrings> = withPacks<NameCardStrings>('web/src/v2/daily/names/strings-name-card.ts#NAME_CARD', { ar, en, ur, id, ms, tr, fr, es, bn, hi })
