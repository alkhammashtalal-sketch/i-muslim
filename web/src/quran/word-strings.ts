// Interface strings of the word sheet, the ayah sheet's words and «التجويد الملوّن» (add-ons 0072-add65 §3,
// 0072-add66). Arabic as Talal wrote it where he wrote it; Arabic and English reviewed, the other eight machine
// translations of the interface (CLAUDE.md §4). The rule names themselves are in tajweed-rules.json, in Arabic with
// their Latin pronunciation.
import type { Lang } from '../../../shared/api'
import { withPacks } from '../i18n/pack-core'

export type WordStrings = {
  /** The word sheet's title, and what a screen reader says for a word of the ayah sheet ({n} of {m}). */
  title: string
  wordLabel: string
  /** The faint line under the ayah, the first time only (add66 §1): with the word's audio, and without it (add-on
   *  0072-add72 §3: no promise of a pronunciation while the word's «استمع» is hidden). */
  hint: string
  hintNoAudio: string
  /** The word's «استمع» (add72 §3), shown only once the word audio is served. */
  listen: string
  /** Under the colour key (add72 §2). */
  keyRiwaya: string
  meaning: string
  rules: string
  /** The ayah's letters did not agree with QUL's, so it has no colours (add65 §4). */
  noColors: string
  source: string
  sameReading: string
  prev: string
  next: string
  prevLabel: string
  nextLabel: string
  back: string
  tajweedBy: string
  meaningBy: string
  /** Under a word meaning from Quran Foundation (Persian and Tamil, word-meanings.ts): followed by the name «Quran
   *  Foundation», a proper name written apart, never inside the Arabic sentence (as in qf-strings.ts). */
  meaningByQf: string
  /** What a screen reader says for an ayah in the reading (add66): its number, its sura, and the double tap. */
  ayahLabel: string
  switchLabel: string
  switchHint: string
  keyTitle: string
  /** An ayah's end where a tap opens nothing (another riwaya's text, add-on 0072-add150 §3): its number and its sura. */
  ayahName: string
  /** A line only screen readers read, at the start of the reader (add-on 0072-add150 §3): the Quran's words are not
   *  read by the machine voice (CLAUDE.md §11), and the human recitation is under «استمع»: {listen} is that button's
   *  own name in the view. */
  listenHint: string
}

const ar: WordStrings = {
  title: 'الكلمة {n} من {m}',
  wordLabel: 'الكلمة {n} من {m}، اضغط مرتين لمعناها',
  hint: 'المس أي كلمة لمعناها ونطقها',
  hintNoAudio: 'المس أي كلمة لمعناها',
  listen: 'استمع',
  keyRiwaya: 'على رواية حفص عن عاصم من طريق الشاطبية',
  meaning: 'المعنى',
  rules: 'التجويد',
  noColors: 'ألوان التجويد غير متاحة لهذه الآية.',
  source: 'من مصحف المدينة النبوية، رواية حفص، مجمع الملك فهد',
  sameReading: 'الفرق بين الرسمين في الكتابة فقط، والقراءة واحدة',
  prev: 'السابق',
  next: 'التالي',
  prevLabel: 'السابق، الكلمة {n} من {m}',
  nextLabel: 'التالي، الكلمة {n} من {m}',
  back: 'رجوع إلى الآية',
  tajweedBy: 'ألوان التجويد من المكتبة القرآنية الشاملة',
  meaningBy: 'معنى الكلمة من المكتبة القرآنية الشاملة',
  meaningByQf: 'معنى الكلمة من',
  ayahLabel: 'آية {n} من سورة {name}، اضغط مرتين للتفسير',
  switchLabel: 'التجويد الملوّن',
  switchHint: 'يلوّن «صفحة» بمصحف حفص، والآية في ورقتها، بأحكام التجويد. والقراءة بلا ألوان ما دام مطفأً.',
  keyTitle: 'مفتاح الألوان',
  ayahName: 'آية {n} من سورة {name}',
  listenHint: 'لسماع التلاوة بصوت قارئ، استعمل زر «{listen}».',
}

const en: WordStrings = {
  title: 'Word {n} of {m}',
  wordLabel: 'Word {n} of {m}, double-tap for its meaning',
  hint: 'Touch any word for its meaning and pronunciation',
  hintNoAudio: 'Touch any word for its meaning',
  listen: 'Listen',
  keyRiwaya: 'By the narration of Hafs from ʿAsim, by way of al-Shatibiyyah',
  meaning: 'Meaning',
  rules: 'Tajweed',
  noColors: 'Tajweed colours are not available for this ayah.',
  source: 'From the Madinah Mushaf, Hafs narration, King Fahd Complex',
  sameReading: 'The two scripts differ in writing only; the reading is the same',
  prev: 'Previous',
  next: 'Next',
  prevLabel: 'Previous, word {n} of {m}',
  nextLabel: 'Next, word {n} of {m}',
  back: 'Back to the ayah',
  tajweedBy: 'Tajweed colours: QUL (Quranic Universal Library)',
  meaningBy: 'Word meanings: QuranWBW, via QUL',
  meaningByQf: 'Word meanings from',
  ayahLabel: 'Ayah {n} of {name}, double-tap for the tafsir',
  switchLabel: 'Coloured tajweed',
  switchHint: 'Colours «Page» in the Hafs mushaf, and the ayah in its sheet, by the rules of tajweed. Reading has no colours while it is off.',
  keyTitle: 'Colour key',
  ayahName: 'Ayah {n} of {name}',
  listenHint: 'To hear the recitation in a reciter’s voice, use the «{listen}» button.',
}

const ur: WordStrings = {
  title: 'لفظ {n} از {m}',
  wordLabel: 'لفظ {n} از {m}، معنی کے لیے دو بار تھپتھپائیں',
  hint: 'کسی بھی لفظ کو اس کے معنی اور تلفظ کے لیے چھوئیں',
  hintNoAudio: 'کسی بھی لفظ کو اس کے معنی کے لیے چھوئیں',
  listen: 'سنیں',
  keyRiwaya: 'روایتِ حفص عن عاصم، بطریقِ شاطبیہ',
  meaning: 'معنی',
  rules: 'تجوید',
  noColors: 'اس آیت کے لیے تجوید کے رنگ دستیاب نہیں۔',
  source: 'مصحفِ مدینہ نبویہ، روایتِ حفص، مجمع ملک فہد',
  sameReading: 'دونوں رسم الخط میں فرق صرف لکھائی کا ہے، قراءت ایک ہے',
  prev: 'پچھلا',
  next: 'اگلا',
  prevLabel: 'پچھلا، لفظ {n} از {m}',
  nextLabel: 'اگلا، لفظ {n} از {m}',
  back: 'آیت پر واپس',
  tajweedBy: 'تجوید کے رنگ: QUL',
  meaningBy: 'الفاظ کے معانی: QuranWBW، بذریعہ QUL',
  meaningByQf: 'الفاظ کے معانی:',
  ayahLabel: '{name} کی آیت {n}، تفسیر کے لیے دو بار تھپتھپائیں',
  switchLabel: 'رنگین تجوید',
  switchHint: 'مصحفِ حفص میں «صفحہ» اور شیٹ میں آیت کو تجوید کے احکام سے رنگتا ہے۔ بند ہو تو متن بغیر رنگوں کے رہتا ہے۔',
  keyTitle: 'رنگوں کی کلید',
  ayahName: '{name} کی آیت {n}',
  listenHint: 'قاری کی آواز میں تلاوت سننے کے لیے «{listen}» کا بٹن استعمال کریں۔',
}

const id: WordStrings = {
  title: 'Kata {n} dari {m}',
  wordLabel: 'Kata {n} dari {m}, ketuk dua kali untuk artinya',
  hint: 'Sentuh kata mana pun untuk arti dan pelafalannya',
  hintNoAudio: 'Sentuh kata mana pun untuk artinya',
  listen: 'Dengarkan',
  keyRiwaya: 'Menurut riwayat Hafs dari ʿAshim, jalur asy-Syathibiyyah',
  meaning: 'Arti',
  rules: 'Tajwid',
  noColors: 'Warna tajwid tidak tersedia untuk ayat ini.',
  source: 'Dari Mushaf Madinah, riwayat Hafs, Kompleks Raja Fahd',
  sameReading: 'Perbedaan kedua rasm hanya pada tulisan; bacaannya sama',
  prev: 'Sebelumnya',
  next: 'Berikutnya',
  prevLabel: 'Sebelumnya, kata {n} dari {m}',
  nextLabel: 'Berikutnya, kata {n} dari {m}',
  back: 'Kembali ke ayat',
  tajweedBy: 'Warna tajwid: QUL (Quranic Universal Library)',
  meaningBy: 'Arti kata: QuranWBW, melalui QUL',
  meaningByQf: 'Arti kata:',
  ayahLabel: 'Ayat {n} dari {name}, ketuk dua kali untuk tafsir',
  switchLabel: 'Tajwid berwarna',
  switchHint: 'Mewarnai «Halaman» pada mushaf Hafs, dan ayat di lembarnya, menurut hukum tajwid. Bacaan tanpa warna selama dimatikan.',
  keyTitle: 'Keterangan warna',
  ayahName: 'Ayat {n} dari {name}',
  listenHint: 'Untuk mendengar tilawah dengan suara qari, gunakan tombol «{listen}».',
}

const ms: WordStrings = {
  title: 'Perkataan {n} daripada {m}',
  wordLabel: 'Perkataan {n} daripada {m}, ketik dua kali untuk maknanya',
  hint: 'Sentuh mana-mana perkataan untuk makna dan sebutannya',
  hintNoAudio: 'Sentuh mana-mana perkataan untuk maknanya',
  listen: 'Dengar',
  keyRiwaya: 'Mengikut riwayat Hafs daripada ʿAsim, melalui jalur al-Syatibiyyah',
  meaning: 'Makna',
  rules: 'Tajwid',
  noColors: 'Warna tajwid tidak tersedia untuk ayat ini.',
  source: 'Daripada Mushaf Madinah, riwayat Hafs, Kompleks Raja Fahd',
  sameReading: 'Perbezaan kedua-dua rasm hanya pada tulisan; bacaannya sama',
  prev: 'Sebelumnya',
  next: 'Seterusnya',
  prevLabel: 'Sebelumnya, perkataan {n} daripada {m}',
  nextLabel: 'Seterusnya, perkataan {n} daripada {m}',
  back: 'Kembali ke ayat',
  tajweedBy: 'Warna tajwid: QUL (Quranic Universal Library)',
  meaningBy: 'Makna perkataan: QuranWBW, melalui QUL',
  meaningByQf: 'Makna perkataan:',
  ayahLabel: 'Ayat {n} daripada {name}, ketik dua kali untuk tafsir',
  switchLabel: 'Tajwid berwarna',
  switchHint: 'Mewarnakan «Halaman» dalam mushaf Hafs, dan ayat dalam helaiannya, mengikut hukum tajwid. Bacaan tanpa warna selagi ia dimatikan.',
  keyTitle: 'Petunjuk warna',
  ayahName: 'Ayat {n} daripada {name}',
  listenHint: 'Untuk mendengar bacaan dengan suara qari, gunakan butang «{listen}».',
}

const tr: WordStrings = {
  title: 'Kelime {n} / {m}',
  wordLabel: 'Kelime {n} / {m}, anlamı için iki kez dokunun',
  hint: 'Anlamı ve telaffuzu için herhangi bir kelimeye dokunun',
  hintNoAudio: 'Anlamı için herhangi bir kelimeye dokunun',
  listen: 'Dinle',
  keyRiwaya: 'Hafs’ın Âsım’dan rivayeti, Şâtıbiyye tarikiyle',
  meaning: 'Anlam',
  rules: 'Tecvid',
  noColors: 'Bu ayet için tecvid renkleri mevcut değil.',
  source: 'Medine Mushafı, Hafs rivayeti, Kral Fahd Kompleksi',
  sameReading: 'İki hat arasındaki fark yalnızca yazıdadır; okuyuş aynıdır',
  prev: 'Önceki',
  next: 'Sonraki',
  prevLabel: 'Önceki, kelime {n} / {m}',
  nextLabel: 'Sonraki, kelime {n} / {m}',
  back: 'Ayete dön',
  tajweedBy: 'Tecvid renkleri: QUL (Quranic Universal Library)',
  meaningBy: 'Kelime anlamları: QuranWBW, QUL aracılığıyla',
  meaningByQf: 'Kelime anlamları:',
  ayahLabel: '{name}, {n}. ayet, tefsir için iki kez dokunun',
  switchLabel: 'Renkli tecvid',
  switchHint: 'Hafs mushafında «Sayfa» görünümünü ve sayfasındaki ayeti tecvid kurallarına göre renklendirir. Kapalıyken okuma renksizdir.',
  keyTitle: 'Renk anahtarı',
  ayahName: '{name}, {n}. ayet',
  listenHint: 'Tilaveti bir kârinin sesinden dinlemek için «{listen}» düğmesini kullanın.',
}

const fr: WordStrings = {
  title: 'Mot {n} sur {m}',
  wordLabel: 'Mot {n} sur {m}, touchez deux fois pour son sens',
  hint: 'Touchez un mot pour son sens et sa prononciation',
  hintNoAudio: 'Touchez un mot pour son sens',
  listen: 'Écouter',
  keyRiwaya: 'Selon la lecture de Hafs d’après ʿAsim, par la voie de la Shatibiyya',
  meaning: 'Sens',
  rules: 'Tajwid',
  noColors: 'Les couleurs du tajwid ne sont pas disponibles pour ce verset.',
  source: 'Du Mushaf de Médine, lecture de Hafs, Complexe du Roi Fahd',
  sameReading: 'Les deux graphies ne diffèrent que par l’écriture ; la lecture est la même',
  prev: 'Précédent',
  next: 'Suivant',
  prevLabel: 'Précédent, mot {n} sur {m}',
  nextLabel: 'Suivant, mot {n} sur {m}',
  back: 'Retour au verset',
  tajweedBy: 'Couleurs du tajwid : QUL (Quranic Universal Library)',
  meaningBy: 'Sens des mots : QuranWBW, via QUL',
  meaningByQf: 'Sens des mots :',
  ayahLabel: 'Verset {n} de {name}, touchez deux fois pour le tafsir',
  switchLabel: 'Tajwid en couleurs',
  switchHint: 'Colore « Page » dans le mushaf de Hafs, et le verset dans sa fiche, selon les règles du tajwid. La lecture reste sans couleurs tant qu’il est désactivé.',
  keyTitle: 'Légende des couleurs',
  ayahName: 'Verset {n} de {name}',
  listenHint: 'Pour écouter la récitation par la voix d’un récitant, utilisez le bouton «{listen}».',
}

const es: WordStrings = {
  title: 'Palabra {n} de {m}',
  wordLabel: 'Palabra {n} de {m}, toca dos veces para su significado',
  hint: 'Toca cualquier palabra para su significado y pronunciación',
  hintNoAudio: 'Toca cualquier palabra para su significado',
  listen: 'Escuchar',
  keyRiwaya: 'Según la narración de Hafs de ʿAsim, por la vía de la Shatibiyya',
  meaning: 'Significado',
  rules: 'Tajwid',
  noColors: 'Los colores del tajwid no están disponibles para esta aleya.',
  source: 'Del Mushaf de Medina, narración de Hafs, Complejo del Rey Fahd',
  sameReading: 'Las dos grafías difieren solo en la escritura; la lectura es la misma',
  prev: 'Anterior',
  next: 'Siguiente',
  prevLabel: 'Anterior, palabra {n} de {m}',
  nextLabel: 'Siguiente, palabra {n} de {m}',
  back: 'Volver a la aleya',
  tajweedBy: 'Colores del tajwid: QUL (Quranic Universal Library)',
  meaningBy: 'Significado de las palabras: QuranWBW, vía QUL',
  meaningByQf: 'Significado de las palabras:',
  ayahLabel: 'Aleya {n} de {name}, toca dos veces para el tafsir',
  switchLabel: 'Tajwid en colores',
  switchHint: 'Colorea «Página» en el mushaf de Hafs, y la aleya en su hoja, según las reglas del tajwid. La lectura queda sin colores mientras esté apagado.',
  keyTitle: 'Clave de colores',
  ayahName: 'Aleya {n} de {name}',
  listenHint: 'Para escuchar la recitación con la voz de un recitador, usa el botón «{listen}».',
}

const bn: WordStrings = {
  title: 'শব্দ {n} / {m}',
  wordLabel: 'শব্দ {n} / {m}, অর্থের জন্য দুবার ট্যাপ করুন',
  hint: 'অর্থ ও উচ্চারণের জন্য যেকোনো শব্দ স্পর্শ করুন',
  hintNoAudio: 'অর্থের জন্য যেকোনো শব্দ স্পর্শ করুন',
  listen: 'শুনুন',
  keyRiwaya: 'হাফস আন আসিম রিওয়ায়াত অনুযায়ী, শাতিবিয়্যার পথে',
  meaning: 'অর্থ',
  rules: 'তাজবীদ',
  noColors: 'এই আয়াতের জন্য তাজবীদের রং পাওয়া যায়নি।',
  source: 'মদিনা মুসহাফ থেকে, হাফস রিওয়ায়াত, বাদশাহ ফাহাদ কমপ্লেক্স',
  sameReading: 'দুই লিপির পার্থক্য কেবল লেখায়; পাঠ একই',
  prev: 'আগের',
  next: 'পরের',
  prevLabel: 'আগের, শব্দ {n} / {m}',
  nextLabel: 'পরের, শব্দ {n} / {m}',
  back: 'আয়াতে ফিরুন',
  tajweedBy: 'তাজবীদের রং: QUL (Quranic Universal Library)',
  meaningBy: 'শব্দের অর্থ: QuranWBW, QUL-এর মাধ্যমে',
  meaningByQf: 'শব্দের অর্থ:',
  ayahLabel: '{name}-এর আয়াত {n}, তাফসীরের জন্য দুবার ট্যাপ করুন',
  switchLabel: 'রঙিন তাজবীদ',
  switchHint: 'হাফস মুসহাফে «পৃষ্ঠা» এবং শিটে আয়াতকে তাজবীদের নিয়মে রাঙায়। বন্ধ থাকলে পাঠ রংহীন।',
  keyTitle: 'রঙের সূচি',
  ayahName: '{name}-এর আয়াত {n}',
  listenHint: 'ক্বারীর কণ্ঠে তিলাওয়াত শুনতে «{listen}» বোতামটি ব্যবহার করুন।',
}

const hi: WordStrings = {
  title: 'शब्द {n} / {m}',
  wordLabel: 'शब्द {n} / {m}, अर्थ के लिए दो बार टैप करें',
  hint: 'अर्थ और उच्चारण के लिए किसी भी शब्द को छुएँ',
  hintNoAudio: 'अर्थ के लिए किसी भी शब्द को छुएँ',
  listen: 'सुनें',
  keyRiwaya: 'हफ़्स अन आसिम की रिवायत के अनुसार, शातिबिय्या के तरीक़ से',
  meaning: 'अर्थ',
  rules: 'तजवीद',
  noColors: 'इस आयत के लिए तजवीद के रंग उपलब्ध नहीं हैं।',
  source: 'मदीना मुसहफ़ से, हफ़्स रिवायत, किंग फ़हद कॉम्प्लेक्स',
  sameReading: 'दोनों लिपियों में अंतर केवल लिखावट का है; पढ़ना एक ही है',
  prev: 'पिछला',
  next: 'अगला',
  prevLabel: 'पिछला, शब्द {n} / {m}',
  nextLabel: 'अगला, शब्द {n} / {m}',
  back: 'आयत पर वापस',
  tajweedBy: 'तजवीद के रंग: QUL (Quranic Universal Library)',
  meaningBy: 'शब्दों के अर्थ: QuranWBW, QUL के माध्यम से',
  meaningByQf: 'शब्दों के अर्थ:',
  ayahLabel: '{name} की आयत {n}, तफ़सीर के लिए दो बार टैप करें',
  switchLabel: 'रंगीन तजवीद',
  switchHint: 'हफ़्स मुसहफ़ में «पृष्ठ» और शीट में आयत को तजवीद के नियमों से रंगता है। बंद रहने पर पढ़ना बिना रंगों के है।',
  keyTitle: 'रंगों की कुंजी',
  ayahName: '{name} की आयत {n}',
  listenHint: 'क़ारी की आवाज़ में तिलावत सुनने के लिए «{listen}» बटन का इस्तेमाल करें।',
}

export const WORD: Record<Lang, WordStrings> = withPacks<WordStrings>('web/src/quran/word-strings.ts#WORD', { ar, en, ur, id, ms, tr, fr, es, bn, hi })
