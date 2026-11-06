// The tajweed lessons' own words (add-on 0072-add147 §4): neutral labels and headings only. Every text of the lesson
// itself (the poem, the commentary, the book's card, the IslamHouse titles and contributors) comes from its source
// through public/tajweed/tuhfa.json, never from here. ar/en ours; the other eight are machine translations, and the
// page says so (`mt`). No exclamation marks, no Latin letters in the Arabic (worker/test/tajweed-lessons-0072.test.ts).
import type { Lang } from '../../../../shared/api'
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'

export type TajweedStrings = {
  dir: 'rtl' | 'ltr'
  /** the list of the book's sections */
  sectionsH: string
  /** {n} the section, {total} the sections */
  count: string
  prev: string
  next: string
  /** back to the list of sections */
  toList: string
  /** the box of the commentary under a verse */
  noteH: string
  /** a reference under the texts of one page: {p} the printed page */
  pageRef: string
  /** the card of the source */
  sourceH: string
  /** the link to the book on its site */
  openBook: string
  /** {d} the date the pages were read */
  readOn: string
  /** outside Arabic: the lesson's text is the Arabic original */
  arabicOnly: string
  /** outside Arabic: the IslamHouse books in the reader's language */
  booksH: string
  booksNote: string
  /** a book of the list that has a chapter on tajweed among others */
  chapterKind: string
  /** the link to a book's page on IslamHouse */
  openIH: string
  /** the machine-translation mark of the eight */
  mt?: string
  /** the lesson's data is not in this build */
  missing: string
}

const TAJWEED_STRINGS_BASE: Record<BaseLang, TajweedStrings> = {
  ar: {
    dir: 'rtl',
    sectionsH: 'الأبواب',
    count: 'الباب {n} من {total}',
    prev: 'السابق',
    next: 'التالي',
    toList: 'كل الأبواب',
    noteH: 'التعليق',
    pageRef: 'المكتبة الشاملة، ص {p}',
    sourceH: 'المصدر',
    openBook: 'الكتاب في المكتبة الشاملة',
    readOn: 'قُرئت صفحاته يوم {d}',
    arabicOnly: '',
    booksH: '',
    booksNote: '',
    chapterKind: '',
    openIH: '',
    missing: 'نص الدروس غير موجود في هذه النسخة.',
  },
  en: {
    dir: 'ltr',
    sectionsH: 'Sections',
    count: 'Section {n} of {total}',
    prev: 'Previous',
    next: 'Next',
    toList: 'All sections',
    noteH: 'Commentary',
    pageRef: 'Shamela, p. {p}',
    sourceH: 'Source',
    openBook: 'The book on Shamela',
    readOn: 'Its pages were read on {d}',
    arabicOnly: 'The lesson is the Arabic original as in its source, with no translation in the app.',
    booksH: 'Tajweed books in English',
    booksNote: 'From IslamHouse, each with its title and contributors as its page gives them.',
    chapterKind: 'A book with a chapter on tajweed',
    openIH: 'Open on IslamHouse',
    missing: 'The lessons’ text is not in this build.',
  },
  ur: {
    dir: 'rtl',
    sectionsH: 'ابواب',
    count: 'باب {n} از {total}',
    prev: 'پچھلا',
    next: 'اگلا',
    toList: 'تمام ابواب',
    noteH: 'شرح',
    pageRef: 'المکتبۃ الشاملۃ، صفحہ {p}',
    sourceH: 'ماخذ',
    openBook: 'کتاب المکتبۃ الشاملۃ پر',
    readOn: 'اس کے صفحات {d} کو پڑھے گئے',
    arabicOnly: 'یہ سبق اپنے ماخذ کے مطابق اصل عربی متن ہے، ایپ میں اس کا ترجمہ نہیں ہے۔',
    booksH: 'اردو میں تجوید کی کتابیں',
    booksNote: 'IslamHouse سے، ہر کتاب اپنے عنوان اور معاونین کے ساتھ جیسا کہ اس کے صفحے پر ہے۔',
    chapterKind: 'ایک کتاب جس میں تجوید کا ایک باب ہے',
    openIH: 'IslamHouse پر کھولیں',
    mt: 'اس صفحے کے عنوانات مشینی ترجمہ ہیں۔',
    missing: 'اسباق کا متن اس نسخے میں نہیں ہے۔',
  },
  id: {
    dir: 'ltr',
    sectionsH: 'Bab-bab',
    count: 'Bab {n} dari {total}',
    prev: 'Sebelumnya',
    next: 'Berikutnya',
    toList: 'Semua bab',
    noteH: 'Penjelasan',
    pageRef: 'al-Maktabah asy-Syamilah, hlm. {p}',
    sourceH: 'Sumber',
    openBook: 'Kitab ini di al-Maktabah asy-Syamilah',
    readOn: 'Halamannya dibaca pada {d}',
    arabicOnly: 'Pelajaran ini adalah teks Arab aslinya sebagaimana dalam sumbernya, tanpa terjemahan di aplikasi.',
    booksH: 'Buku tajwid dalam bahasa Indonesia',
    booksNote: 'Dari IslamHouse, masing-masing dengan judul dan kontributornya sebagaimana di halamannya.',
    chapterKind: 'Buku yang memuat satu bab tentang tajwid',
    openIH: 'Buka di IslamHouse',
    mt: 'Judul-judul di halaman ini adalah terjemahan mesin.',
    missing: 'Teks pelajaran tidak ada dalam versi ini.',
  },
  ms: {
    dir: 'ltr',
    sectionsH: 'Bab-bab',
    count: 'Bab {n} daripada {total}',
    prev: 'Sebelumnya',
    next: 'Seterusnya',
    toList: 'Semua bab',
    noteH: 'Huraian',
    pageRef: 'al-Maktabah asy-Syamilah, hlm. {p}',
    sourceH: 'Sumber',
    openBook: 'Kitab ini di al-Maktabah asy-Syamilah',
    readOn: 'Halamannya dibaca pada {d}',
    arabicOnly: 'Pelajaran ini ialah teks Arab asal seperti dalam sumbernya, tanpa terjemahan dalam aplikasi.',
    booksH: 'Buku tajwid dalam bahasa Melayu',
    booksNote: 'Daripada IslamHouse, setiap satu dengan tajuk dan penyumbangnya seperti di halamannya.',
    chapterKind: 'Buku yang mengandungi satu bab tentang tajwid',
    openIH: 'Buka di IslamHouse',
    mt: 'Tajuk-tajuk di halaman ini ialah terjemahan mesin.',
    missing: 'Teks pelajaran tiada dalam versi ini.',
  },
  tr: {
    dir: 'ltr',
    sectionsH: 'Bölümler',
    count: 'Bölüm {n} / {total}',
    prev: 'Geri',
    next: 'İleri',
    toList: 'Tüm bölümler',
    noteH: 'Açıklama',
    pageRef: 'el-Mektebetü’ş-Şâmile, s. {p}',
    sourceH: 'Kaynak',
    openBook: 'Kitap el-Mektebetü’ş-Şâmile’de',
    readOn: 'Sayfaları {d} tarihinde okundu',
    arabicOnly: 'Ders, kaynağındaki gibi Arapça asıl metindir; uygulamada çevirisi yoktur.',
    booksH: 'Türkçe tecvid kitapları',
    booksNote: 'IslamHouse’tan, her biri sayfasında yazıldığı gibi başlığı ve katkıda bulunanlarıyla.',
    chapterKind: 'İçinde tecvid bölümü olan bir kitap',
    openIH: 'IslamHouse’ta aç',
    mt: 'Bu sayfadaki başlıklar makine çevirisidir.',
    missing: 'Derslerin metni bu sürümde yok.',
  },
  fr: {
    dir: 'ltr',
    sectionsH: 'Chapitres',
    count: 'Chapitre {n} sur {total}',
    prev: 'Précédent',
    next: 'Suivant',
    toList: 'Tous les chapitres',
    noteH: 'Commentaire',
    pageRef: 'al-Maktaba ash-Shamila, p. {p}',
    sourceH: 'Source',
    openBook: 'Le livre dans al-Maktaba ash-Shamila',
    readOn: 'Ses pages ont été lues le {d}',
    arabicOnly: 'La leçon est l’original arabe tel que dans sa source, sans traduction dans l’application.',
    booksH: 'Livres de tajwid en français',
    booksNote: 'D’IslamHouse, chacun avec son titre et ses contributeurs tels que sa page les donne.',
    chapterKind: 'Un livre avec un chapitre sur le tajwid',
    openIH: 'Ouvrir sur IslamHouse',
    mt: 'Les titres de cette page sont une traduction automatique.',
    missing: 'Le texte des leçons n’est pas dans cette version.',
  },
  es: {
    dir: 'ltr',
    sectionsH: 'Capítulos',
    count: 'Capítulo {n} de {total}',
    prev: 'Anterior',
    next: 'Siguiente',
    toList: 'Todos los capítulos',
    noteH: 'Comentario',
    pageRef: 'al-Maktaba ash-Shamila, p. {p}',
    sourceH: 'Fuente',
    openBook: 'El libro en al-Maktaba ash-Shamila',
    readOn: 'Sus páginas se leyeron el {d}',
    arabicOnly: 'La lección es el original árabe tal como está en su fuente, sin traducción en la aplicación.',
    booksH: 'Libros de tajwid en español',
    booksNote: 'De IslamHouse, cada uno con su título y sus colaboradores tal como los da su página.',
    chapterKind: 'Un libro con un capítulo sobre el tajwid',
    openIH: 'Abrir en IslamHouse',
    mt: 'Los títulos de esta página son una traducción automática.',
    missing: 'El texto de las lecciones no está en esta versión.',
  },
  bn: {
    dir: 'ltr',
    sectionsH: 'অধ্যায়সমূহ',
    count: 'অধ্যায় {n} / {total}',
    prev: 'আগের',
    next: 'পরের',
    toList: 'সব অধ্যায়',
    noteH: 'ব্যাখ্যা',
    pageRef: 'আল-মাকতাবা আশ-শামিলা, পৃ. {p}',
    sourceH: 'উৎস',
    openBook: 'বইটি আল-মাকতাবা আশ-শামিলায়',
    readOn: 'এর পৃষ্ঠাগুলো {d} তারিখে পড়া হয়েছে',
    arabicOnly: 'পাঠটি তার উৎসের মতো মূল আরবি পাঠ্য, অ্যাপে এর অনুবাদ নেই।',
    booksH: 'বাংলায় তাজবীদের বই',
    booksNote: 'IslamHouse থেকে, প্রতিটি তার পৃষ্ঠায় যেমন আছে তেমন শিরোনাম ও অবদানকারীসহ।',
    chapterKind: 'তাজবীদের একটি অধ্যায়সহ একটি বই',
    openIH: 'IslamHouse-এ খুলুন',
    mt: 'এই পৃষ্ঠার শিরোনামগুলো যান্ত্রিক অনুবাদ।',
    missing: 'পাঠগুলোর পাঠ্য এই সংস্করণে নেই।',
  },
  hi: {
    dir: 'ltr',
    sectionsH: 'अध्याय',
    count: 'अध्याय {n} / {total}',
    prev: 'पिछला',
    next: 'अगला',
    toList: 'सभी अध्याय',
    noteH: 'व्याख्या',
    pageRef: 'अल-मकतबा अश-शामिला, पृ. {p}',
    sourceH: 'स्रोत',
    openBook: 'किताब अल-मकतबा अश-शामिला पर',
    readOn: 'इसके पृष्ठ {d} को पढ़े गए',
    arabicOnly: 'यह पाठ अपने स्रोत के अनुसार मूल अरबी पाठ है, ऐप में इसका अनुवाद नहीं है।',
    booksH: 'हिंदी में तजवीद की किताबें',
    booksNote: 'IslamHouse से, हर किताब अपने पृष्ठ के अनुसार शीर्षक और योगदानकर्ताओं के साथ।',
    chapterKind: 'तजवीद के एक अध्याय वाली किताब',
    openIH: 'IslamHouse पर खोलें',
    mt: 'इस पृष्ठ के शीर्षक मशीनी अनुवाद हैं।',
    missing: 'पाठों का पाठ इस संस्करण में नहीं है।',
  },
}
export const TAJWEED_STRINGS: Record<Lang, TajweedStrings> = withPacks<TajweedStrings>('web/src/lessons/tajweed/strings.ts#TAJWEED_STRINGS', TAJWEED_STRINGS_BASE)

/** A label with its {placeholders} filled. */
export const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '')
