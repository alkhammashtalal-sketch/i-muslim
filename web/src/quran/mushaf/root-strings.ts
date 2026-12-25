import type { Lang } from '../../../../shared/api'
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'

// Search by root (add-on 0072-add144 §2): its strings in the ten languages, Arabic first (Arabic and English reviewed,
// the other eight machine-translated like the rest of the interface). No Latin inside the Arabic (CLAUDE.md §8): the
// sources are named in Arabic, and the corpus's address is the link's target, not its text.
export type RootStrings = {
  /** The field's hint on «الجذر». */
  rootHint: string
  /** {root} the root's letters apart, {n} its words, {m} their ayat. */
  rootResults: string
  rootNone: string
  rootSuggest: string
  /** A chip's label for a screen reader: {root}. */
  rootChip: string
  /** A word the two sources root differently: {word} (the Complex's word), {a} the corpus's root, {b} QUL's. */
  rootTwo: string
  /** In rootTwo, where one source gives no root. */
  rootNoRoot: string
  /** Under the results, with the corpus (add-on 0072-add144 §2): where the roots and the text come from; the link
   *  (rootSite) follows it. */
  rootFrom: string
  rootSite: string
  /** Under the results, from QUL alone (add-on 0072-add147 §2): the same, and its link (rootSiteQul). */
  rootFromQul: string
  rootSiteQul: string
  /** The ayat whose words are split differently in the source, so some words have no root here: {list} («الحجر ٧ …»). */
  rootGaps: string
}

const ROOTS_BASE: Record<BaseLang, RootStrings> = {
  ar: {
    rootHint: 'اكتب جذرًا، مثل: ر ح م',
    rootResults: 'الجذر {root}: المواضع {n}، والآيات {m}',
    rootNone: 'لا جذر بهذه الحروف في بيانات الجذور.',
    rootSuggest: 'جذور قريبة مما كتبت:',
    rootChip: 'ابحث بالجذر {root}',
    rootTwo: 'يختلف المصدران في جذر «{word}»: {a} في المدوّنة، و{b} في المكتبة القرآنية الشاملة',
    rootNoRoot: 'لا جذر',
    rootFrom: 'الجذور من «المدوّنة القرآنية العربية» بجامعة ليدز، وقوبلت كلمةً كلمةً بالمكتبة القرآنية الشاملة. والنص من ملف مجمع الملك فهد، رواية حفص.',
    rootSite: 'موقع المدوّنة',
    rootFromQul: 'الجذور من «المكتبة القرآنية الشاملة»، والنص من ملف مجمع الملك فهد، رواية حفص.',
    rootSiteQul: 'موقع المكتبة',
    rootGaps: 'ويختلف تقسيم بعض الكلمات بين المصدر ونص المجمع، فبقيت بلا جذر هنا في: {list}.',
  },
  en: {
    rootHint: 'Type a root in Arabic letters, e.g. ر ح م',
    rootResults: 'Root {root}: {n} places in {m} ayahs',
    rootNone: 'No root with these letters in the roots data.',
    rootSuggest: 'Roots close to what you typed:',
    rootChip: 'Search by the root {root}',
    rootTwo: 'The two sources differ on the root of «{word}»: {a} in the Corpus, {b} in QUL',
    rootNoRoot: 'no root',
    rootFrom: 'Roots from the Quranic Arabic Corpus (University of Leeds), compared word by word with QUL (Quranic Universal Library). The text is from the King Fahd Complex’s file, Hafs.',
    rootSite: 'The Corpus’s site',
    rootFromQul: 'Roots from QUL (Quranic Universal Library). The text is from the King Fahd Complex’s file, Hafs.',
    rootSiteQul: 'QUL’s site',
    rootGaps: 'A few words are split differently in the source and in the Complex’s text, so they have no root here, in: {list}.',
  },
  ur: {
    rootHint: 'عربی حروف میں مادہ لکھیں، جیسے: ر ح م',
    rootResults: 'مادہ {root}: {m} آیات میں {n} مقامات',
    rootNone: 'مادوں کے ڈیٹا میں ان حروف کا کوئی مادہ نہیں۔',
    rootSuggest: 'آپ کے لکھے کے قریب مادے:',
    rootChip: 'مادہ {root} سے تلاش کریں',
    rootTwo: '«{word}» کے مادے میں دونوں مصادر مختلف ہیں: کارپس میں {a}، اور جامع قرآنی کتب خانے میں {b}',
    rootNoRoot: 'کوئی مادہ نہیں',
    rootFrom: 'مادے «قرآنی عربی کارپس» (لیڈز یونیورسٹی) سے، جامع قرآنی کتب خانے سے لفظ بہ لفظ موازنے کے ساتھ۔ متن مجمع ملک فہد کی فائل سے، روایت حفص۔',
    rootSite: 'کارپس کی ویب سائٹ',
    rootFromQul: 'مادے «جامع قرآنی کتب خانے» سے۔ متن مجمع ملک فہد کی فائل سے، روایت حفص۔',
    rootSiteQul: 'کتب خانے کی ویب سائٹ',
    rootGaps: 'کچھ الفاظ کی تقسیم ماخذ اور مجمع کے متن میں مختلف ہے، اس لیے یہاں وہ بغیر مادے کے ہیں: {list}۔',
  },
  id: {
    rootHint: 'Tulis akar dengan huruf Arab, mis. ر ح م',
    rootResults: 'Akar {root}: {n} tempat dalam {m} ayat',
    rootNone: 'Tidak ada akar dengan huruf ini dalam data akar.',
    rootSuggest: 'Akar yang dekat dengan tulisan Anda:',
    rootChip: 'Cari dengan akar {root}',
    rootTwo: 'Kedua sumber berbeda tentang akar «{word}»: {a} dalam Corpus, {b} dalam QUL',
    rootNoRoot: 'tanpa akar',
    rootFrom: 'Akar dari Quranic Arabic Corpus (Universitas Leeds), dibandingkan kata demi kata dengan QUL. Teks dari berkas Kompleks Raja Fahd, Hafs.',
    rootSite: 'Situs Corpus',
    rootFromQul: 'Akar dari QUL (Quranic Universal Library). Teks dari berkas Kompleks Raja Fahd, Hafs.',
    rootSiteQul: 'Situs QUL',
    rootGaps: 'Beberapa kata dibagi berbeda dalam sumber dan dalam teks Kompleks, sehingga di sini tanpa akar, pada: {list}.',
  },
  ms: {
    rootHint: 'Tulis akar dengan huruf Arab, cth. ر ح م',
    rootResults: 'Akar {root}: {n} tempat dalam {m} ayat',
    rootNone: 'Tiada akar dengan huruf ini dalam data akar.',
    rootSuggest: 'Akar yang hampir dengan tulisan anda:',
    rootChip: 'Cari dengan akar {root}',
    rootTwo: 'Kedua-dua sumber berbeza tentang akar «{word}»: {a} dalam Corpus, {b} dalam QUL',
    rootNoRoot: 'tiada akar',
    rootFrom: 'Akar daripada Quranic Arabic Corpus (Universiti Leeds), dibandingkan perkataan demi perkataan dengan QUL. Teks daripada fail Kompleks Raja Fahd, Hafs.',
    rootSite: 'Laman Corpus',
    rootFromQul: 'Akar daripada QUL (Quranic Universal Library). Teks daripada fail Kompleks Raja Fahd, Hafs.',
    rootSiteQul: 'Laman QUL',
    rootGaps: 'Beberapa perkataan dibahagi berbeza dalam sumber dan dalam teks Kompleks, maka di sini tanpa akar, pada: {list}.',
  },
  tr: {
    rootHint: 'Arap harfleriyle bir kök yazın, ör. ر ح م',
    rootResults: '{root} kökü: {m} ayette {n} yer',
    rootNone: 'Kök verisinde bu harflerle bir kök yok.',
    rootSuggest: 'Yazdığınıza yakın kökler:',
    rootChip: '{root} köküyle ara',
    rootTwo: 'İki kaynak «{word}» kelimesinin kökünde ayrılıyor: Corpus’ta {a}, QUL’da {b}',
    rootNoRoot: 'kök yok',
    rootFrom: 'Kökler Quranic Arabic Corpus’tan (Leeds Üniversitesi), QUL ile kelime kelime karşılaştırıldı. Metin Kral Fahd Kompleksi’nin dosyasından, Hafs.',
    rootSite: 'Corpus’un sitesi',
    rootFromQul: 'Kökler QUL’dan (Quranic Universal Library). Metin Kral Fahd Kompleksi’nin dosyasından, Hafs.',
    rootSiteQul: 'QUL’un sitesi',
    rootGaps: 'Bazı kelimeler kaynakta ve Kompleksin metninde farklı bölündüğü için burada kökü yok: {list}.',
  },
  fr: {
    rootHint: 'Écrivez une racine en lettres arabes, p. ex. ر ح م',
    rootResults: 'Racine {root} : {n} occurrences dans {m} versets',
    rootNone: 'Aucune racine avec ces lettres dans les données des racines.',
    rootSuggest: 'Racines proches de ce que vous avez écrit :',
    rootChip: 'Rechercher la racine {root}',
    rootTwo: 'Les deux sources diffèrent sur la racine de «{word}» : {a} dans le Corpus, {b} dans QUL',
    rootNoRoot: 'sans racine',
    rootFrom: 'Racines du Quranic Arabic Corpus (Université de Leeds), comparées mot à mot avec QUL. Le texte vient du fichier du Complexe du Roi Fahd, Hafs.',
    rootSite: 'Le site du Corpus',
    rootFromQul: 'Racines de QUL (Quranic Universal Library). Le texte vient du fichier du Complexe du Roi Fahd, Hafs.',
    rootSiteQul: 'Le site de QUL',
    rootGaps: 'Quelques mots sont découpés autrement dans la source et dans le texte du Complexe ; ils n’ont donc pas de racine ici, dans : {list}.',
  },
  es: {
    rootHint: 'Escribe una raíz en letras árabes, p. ej. ر ح م',
    rootResults: 'Raíz {root}: {n} lugares en {m} aleyas',
    rootNone: 'Ninguna raíz con estas letras en los datos de raíces.',
    rootSuggest: 'Raíces cercanas a lo que escribiste:',
    rootChip: 'Buscar por la raíz {root}',
    rootTwo: 'Las dos fuentes difieren en la raíz de «{word}»: {a} en el Corpus, {b} en QUL',
    rootNoRoot: 'sin raíz',
    rootFrom: 'Raíces del Quranic Arabic Corpus (Universidad de Leeds), comparadas palabra por palabra con QUL. El texto es del archivo del Complejo del Rey Fahd, Hafs.',
    rootSite: 'El sitio del Corpus',
    rootFromQul: 'Raíces de QUL (Quranic Universal Library). El texto es del archivo del Complejo del Rey Fahd, Hafs.',
    rootSiteQul: 'El sitio de QUL',
    rootGaps: 'Algunas palabras se dividen de otro modo en la fuente y en el texto del Complejo, así que aquí no tienen raíz, en: {list}.',
  },
  bn: {
    rootHint: 'আরবি অক্ষরে একটি মূল লিখুন, যেমন ر ح م',
    rootResults: 'মূল {root}: {m}টি আয়াতে {n}টি স্থান',
    rootNone: 'মূলের তথ্যে এই অক্ষরের কোনো মূল নেই।',
    rootSuggest: 'আপনার লেখার কাছাকাছি মূল:',
    rootChip: '{root} মূল দিয়ে খুঁজুন',
    rootTwo: '«{word}»-এর মূলে দুই উৎস ভিন্ন: কর্পাসে {a}, QUL-এ {b}',
    rootNoRoot: 'মূল নেই',
    rootFrom: 'মূল কুরআনিক অ্যারাবিক কর্পাস (লিডস বিশ্ববিদ্যালয়) থেকে, QUL-এর সঙ্গে শব্দে শব্দে মিলিয়ে। পাঠ বাদশাহ ফাহাদ কমপ্লেক্সের ফাইল থেকে, হাফস।',
    rootSite: 'কর্পাসের সাইট',
    rootFromQul: 'মূল QUL (Quranic Universal Library) থেকে। পাঠ বাদশাহ ফাহাদ কমপ্লেক্সের ফাইল থেকে, হাফস।',
    rootSiteQul: 'QUL-এর সাইট',
    rootGaps: 'কিছু শব্দ উৎসে ও কমপ্লেক্সের পাঠে ভিন্নভাবে ভাগ করা, তাই এখানে সেগুলোর মূল নেই: {list}।',
  },
  hi: {
    rootHint: 'अरबी अक्षरों में मूल लिखें, जैसे ر ح م',
    rootResults: 'मूल {root}: {m} आयतों में {n} स्थान',
    rootNone: 'मूलों के डेटा में इन अक्षरों का कोई मूल नहीं।',
    rootSuggest: 'आपके लिखे के क़रीब मूल:',
    rootChip: 'मूल {root} से खोजें',
    rootTwo: '«{word}» के मूल में दोनों स्रोत अलग हैं: कॉर्पस में {a}, QUL में {b}',
    rootNoRoot: 'कोई मूल नहीं',
    rootFrom: 'मूल क़ुरआनिक अरबिक कॉर्पस (लीड्स विश्वविद्यालय) से, QUL से शब्दशः मिलाकर। पाठ किंग फ़हद कॉम्प्लेक्स की फ़ाइल से, हफ़्स।',
    rootSite: 'कॉर्पस की साइट',
    rootFromQul: 'मूल QUL (Quranic Universal Library) से। पाठ किंग फ़हद कॉम्प्लेक्स की फ़ाइल से, हफ़्स।',
    rootSiteQul: 'QUL की साइट',
    rootGaps: 'कुछ शब्द स्रोत में और कॉम्प्लेक्स के पाठ में अलग बँटे हैं, इसलिए यहाँ उनका मूल नहीं: {list}।',
  },
}
export const ROOTS: Record<Lang, RootStrings> = withPacks<RootStrings>('web/src/quran/mushaf/root-strings.ts#ROOTS', ROOTS_BASE)
