import type { Lang } from '../../../../shared/api'
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'

// The new reader's strings (add-ons 0072-add129, add130 §1). Arabic and English reviewed with the design
// (relay …/v-wahy/README «النصوص الجديدة», …/v130/README); the eight others machine-translated like the rest of the
// interface. No Quranic text, no ruling, no person's name here.

export type MushafStrings = {
  back: string
  pageN: string
  pageLabel: string
  wordLabel: string
  endLabel: string
  headerLabel: string
  bookmarkPage: string
  unbookmarkPage: string
  showTools: string
  listen: string
  pause: string
  stopListen: string
  masahif: string
  tajweed: string
  teaching: string
  memorize: string
  search: string
  modePage: string
  modeAyah: string
  prevPage: string
  nextPage: string
  goToPage: string
  aboutMushaf: string
  aboutSource: string
  aboutNone: string
  riwayaHafs: string
  print1439: string
  print1422: string
  print1405: string
  otherRiwayat: string
  textMode: string
  textModeNote: string
  chosen: string
  choose: string
  pagesFrom: string
  noPages: string
  headerNote: string
  tajweedOff: string
  tajweedOffNote: string
  marifa: string
  marifaNote: string
  simple: string
  simpleNote: string
  colourKey: string
  keyNote: string
  tajweedOnly1439: string
  paper: string
  paperWhite: string
  paperCream: string
  paperSepia: string
  paperNight: string
  fallback: string
  loading: string
  hiddenWord: string
}

const ar: MushafStrings = {
  back: 'رجوع إلى فهرس السور',
  pageN: 'صفحة {n}',
  pageLabel: 'صفحة {n}، {sura}، {juz}',
  wordLabel: 'الكلمة {w} من الآية {a}، {sura}',
  endLabel: 'نهاية الآية {a}، {sura}',
  headerLabel: 'سورة {name}',
  bookmarkPage: 'علامة على صفحة {n}',
  unbookmarkPage: 'إزالة العلامة من صفحة {n}',
  showTools: 'أظهر أدوات المصحف',
  listen: 'استمع',
  pause: 'إيقاف مؤقت',
  stopListen: 'أوقف التلاوة',
  masahif: 'المصاحف',
  tajweed: 'التجويد',
  teaching: 'المعلّم',
  memorize: 'الحفظ',
  search: 'البحث',
  modePage: 'صفحة المصحف',
  modeAyah: 'آية آية',
  prevPage: 'الصفحة السابقة',
  nextPage: 'الصفحة التالية',
  goToPage: 'اذهب إلى صفحة',
  aboutMushaf: 'عن المصحف',
  aboutSource: 'من المصحف المصوّر على موقع مجمع الملك فهد لطباعة المصحف الشريف',
  aboutNone: 'لا صفحة تعريف لهذه الطبعة في ملفات المجمع المنشورة.',
  riwayaHafs: 'رواية حفص عن عاصم',
  print1439: 'مصحف المدينة النبوية، طبعة ١٤٣٩هـ',
  print1422: 'مصحف المدينة النبوية، طبعة ١٤٢٢هـ',
  print1405: 'مصحف المدينة النبوية، طبعة ١٤٠٥هـ',
  otherRiwayat: 'روايات أخرى',
  textMode: 'نص المصحف بلا صفحات',
  textModeNote: 'نص المجمع بخطه، يجري كالكتاب',
  chosen: 'المصحف الذي تقرأ به الآن',
  choose: 'اختر {name}',
  pagesFrom: 'خطوط الصفحات من',
  noPages: 'صفحات هذه الطبعة لا تصل الآن. يُعرض نص المجمع بخطه.',
  headerNote: 'اسم السورة بخط المجمع، وترويسة هذه الطبعة ليست في ملفاته المنشورة.',
  tajweedOff: 'بلا تلوين',
  tajweedOffNote: 'النص بلون واحد',
  marifa: 'تلوين دار المعرفة',
  marifaNote: 'ألوان خط المجمع الملوّن كما هي',
  simple: 'تلوين مبسط',
  simpleNote: 'أربعة ألوان للأحكام الكبرى',
  colourKey: 'مفتاح الألوان',
  keyNote: 'الألوان من خط الطبعة نفسه، والخطوط تختلف في الرسم لا في القراءة.',
  tajweedOnly1439: 'التلوين في طبعة ١٤٣٩هـ وحدها.',
  paper: 'لون الورق',
  paperWhite: 'أبيض',
  paperCream: 'كريمي',
  paperSepia: 'عاجي',
  paperNight: 'ليلي',
  fallback: 'تعذّر رسم هذه الصفحة بخطها، فهذا نص المجمع لآياتها.',
  loading: 'تُفتح الصفحة…',
  hiddenWord: 'كلمة مخفية، اضغط لكشفها',
}

const en: MushafStrings = {
  back: 'Back to the surahs',
  pageN: 'Page {n}',
  pageLabel: 'Page {n}, {sura}, {juz}',
  wordLabel: 'Word {w} of ayah {a}, {sura}',
  endLabel: 'End of ayah {a}, {sura}',
  headerLabel: 'Surah {name}',
  bookmarkPage: 'Bookmark page {n}',
  unbookmarkPage: 'Remove the bookmark from page {n}',
  showTools: 'Show the mushaf tools',
  listen: 'Listen',
  pause: 'Pause',
  stopListen: 'Stop the recitation',
  masahif: 'Mushafs',
  tajweed: 'Tajweed',
  teaching: 'Teaching',
  memorize: 'Memorize',
  search: 'Search',
  modePage: 'Mushaf page',
  modeAyah: 'Ayah by ayah',
  prevPage: 'Previous page',
  nextPage: 'Next page',
  goToPage: 'Go to page',
  aboutMushaf: 'About this mushaf',
  aboutSource: 'From the printed mushaf on the King Fahd Glorious Quran Printing Complex’s website',
  aboutNone: 'The Complex’s published files have no introduction page for this print.',
  riwayaHafs: 'Hafs ‘an ‘Asim',
  print1439: 'Madinah Mushaf, 1439 AH print',
  print1422: 'Madinah Mushaf, 1422 AH print',
  print1405: 'Madinah Mushaf, 1405 AH print',
  otherRiwayat: 'Other riwayat',
  textMode: 'Mushaf text without pages',
  textModeNote: 'The Complex’s text in its font, flowing like a book',
  chosen: 'The mushaf you are reading now',
  choose: 'Choose {name}',
  pagesFrom: 'Page fonts from',
  noPages: 'This print’s pages cannot be reached now. The Complex’s text is shown in its font.',
  headerNote: 'The surah name in the Complex’s font; this print’s header is not in its published files.',
  tajweedOff: 'No colouring',
  tajweedOffNote: 'The text in one colour',
  marifa: 'Dar al-Maarifa colouring',
  marifaNote: 'The colours of the Complex’s colour font, as they are',
  simple: 'Simplified colouring',
  simpleNote: 'Four colours for the main rules',
  colourKey: 'Colour key',
  keyNote: 'The colours come from this print’s own font. Fonts differ in their script, not in the reading.',
  tajweedOnly1439: 'Colouring is in the 1439 AH print only.',
  paper: 'Paper colour',
  paperWhite: 'White',
  paperCream: 'Cream',
  paperSepia: 'Ivory',
  paperNight: 'Night',
  fallback: 'This page could not be drawn in its font, so this is the Complex’s text of its ayat.',
  loading: 'Opening the page…',
  hiddenWord: 'A hidden word, tap to reveal it',
}

const machine = (base: MushafStrings, o: Partial<MushafStrings>): MushafStrings => ({ ...base, ...o })

const MUSHAF_BASE: Record<BaseLang, MushafStrings> = {
  ar,
  en,
  ur: machine(en, {
    back: 'سورتوں کی فہرست پر واپس', pageN: 'صفحہ {n}', pageLabel: 'صفحہ {n}، {sura}، {juz}', wordLabel: 'آیت {a} کا لفظ {w}، {sura}', endLabel: 'آیت {a} کا اختتام، {sura}', headerLabel: 'سورۂ {name}',
    bookmarkPage: 'صفحہ {n} پر نشان لگائیں', unbookmarkPage: 'صفحہ {n} سے نشان ہٹائیں', showTools: 'مصحف کے اوزار دکھائیں', listen: 'سنیں', pause: 'روکیں', stopListen: 'تلاوت بند کریں',
    masahif: 'مصاحف', tajweed: 'تجوید', teaching: 'معلّم', memorize: 'حفظ', search: 'تلاش', modePage: 'مصحف کا صفحہ', modeAyah: 'آیت بہ آیت', prevPage: 'پچھلا صفحہ', nextPage: 'اگلا صفحہ', goToPage: 'صفحے پر جائیں',
    aboutMushaf: 'اس مصحف کے بارے میں', aboutSource: 'مجمع ملک فہد برائے طباعتِ مصحف شریف کی ویب سائٹ پر تصویری مصحف سے', aboutNone: 'مجمع کی شائع شدہ فائلوں میں اس طباعت کا تعارفی صفحہ نہیں۔',
    riwayaHafs: 'روایت حفص عن عاصم', print1439: 'مصحف مدینہ نبویہ، طباعت ۱۴۳۹ھ', print1422: 'مصحف مدینہ نبویہ، طباعت ۱۴۲۲ھ', print1405: 'مصحف مدینہ نبویہ، طباعت ۱۴۰۵ھ', otherRiwayat: 'دیگر روایات', textMode: 'صفحات کے بغیر مصحف کا متن', textModeNote: 'مجمع کا متن اس کے خط میں، کتاب کی طرح',
    chosen: 'جس مصحف میں آپ ابھی پڑھ رہے ہیں', choose: '{name} منتخب کریں', pagesFrom: 'صفحات کے خطوط از', noPages: 'اس طباعت کے صفحات ابھی دستیاب نہیں۔ مجمع کا متن اس کے خط میں دکھایا گیا ہے۔', headerNote: 'سورت کا نام مجمع کے خط میں؛ اس طباعت کا سرنامہ اس کی شائع شدہ فائلوں میں نہیں۔',
    tajweedOff: 'رنگ کے بغیر', tajweedOffNote: 'متن ایک رنگ میں', marifa: 'دار المعرفہ کی رنگ آمیزی', marifaNote: 'مجمع کے رنگین خط کے رنگ جوں کے توں', simple: 'سادہ رنگ آمیزی', simpleNote: 'بڑے احکام کے لیے چار رنگ', colourKey: 'رنگوں کی کلید', keyNote: 'رنگ اسی طباعت کے خط سے ہیں۔ خطوط رسم میں مختلف ہیں، قراءت میں نہیں۔', tajweedOnly1439: 'رنگ آمیزی صرف ۱۴۳۹ھ کی طباعت میں ہے۔',
    paper: 'کاغذ کا رنگ', paperWhite: 'سفید', paperCream: 'کریمی', paperSepia: 'ہاتھی دانت', paperNight: 'رات', fallback: 'یہ صفحہ اپنے خط میں نہیں بن سکا، اس لیے یہ اس کی آیات کا مجمع والا متن ہے۔', loading: 'صفحہ کھل رہا ہے…',
    hiddenWord: 'چھپا ہوا لفظ، ظاہر کرنے کے لیے چھوئیں',
  }),
  id: machine(en, {
    back: 'Kembali ke daftar surah', pageN: 'Halaman {n}', pageLabel: 'Halaman {n}, {sura}, {juz}', wordLabel: 'Kata {w} dari ayat {a}, {sura}', endLabel: 'Akhir ayat {a}, {sura}', bookmarkPage: 'Tandai halaman {n}', unbookmarkPage: 'Hapus tanda halaman {n}', showTools: 'Tampilkan alat mushaf',
    listen: 'Dengarkan', pause: 'Jeda', stopListen: 'Hentikan tilawah', masahif: 'Mushaf', teaching: 'Muallim', memorize: 'Hafalan', search: 'Cari', modePage: 'Halaman mushaf', modeAyah: 'Ayat per ayat', prevPage: 'Halaman sebelumnya', nextPage: 'Halaman berikutnya', goToPage: 'Ke halaman',
    aboutMushaf: 'Tentang mushaf ini', aboutSource: 'Dari mushaf pindaian di situs Kompleks Percetakan Al-Qur’an Raja Fahd', aboutNone: 'Berkas terbitan Kompleks tidak memuat halaman pengantar untuk cetakan ini.', print1439: 'Mushaf Madinah, cetakan 1439 H', print1422: 'Mushaf Madinah, cetakan 1422 H', print1405: 'Mushaf Madinah, cetakan 1405 H',
    otherRiwayat: 'Riwayat lain', textMode: 'Teks mushaf tanpa halaman', textModeNote: 'Teks Kompleks dengan fonnya, mengalir seperti buku', chosen: 'Mushaf yang sedang Anda baca', choose: 'Pilih {name}', pagesFrom: 'Fon halaman dari', noPages: 'Halaman cetakan ini tidak dapat diakses sekarang. Teks Kompleks ditampilkan dengan fonnya.', headerNote: 'Nama surah dengan fon Kompleks; kepala surah cetakan ini tidak ada dalam berkas terbitannya.',
    tajweedOff: 'Tanpa warna', tajweedOffNote: 'Teks satu warna', marifa: 'Pewarnaan Dar al-Maarifa', marifaNote: 'Warna fon berwarna Kompleks apa adanya', simple: 'Pewarnaan sederhana', simpleNote: 'Empat warna untuk hukum utama', colourKey: 'Keterangan warna', keyNote: 'Warna berasal dari fon cetakan ini. Fon berbeda dalam tulisan, bukan dalam bacaan.', tajweedOnly1439: 'Pewarnaan hanya pada cetakan 1439 H.',
    paper: 'Warna kertas', paperWhite: 'Putih', paperCream: 'Krem', paperSepia: 'Gading', paperNight: 'Malam', fallback: 'Halaman ini tidak dapat digambar dengan fonnya, jadi ini teks Kompleks untuk ayat-ayatnya.', loading: 'Membuka halaman…',
    hiddenWord: 'Kata tersembunyi, ketuk untuk membukanya',
    riwayaHafs: 'Riwayat Hafs dari ‘Ashim',
    tajweed: 'Tajwid',
    headerLabel: 'Surah {name}',
  }),
  ms: machine(en, {
    back: 'Kembali ke senarai surah', pageN: 'Halaman {n}', pageLabel: 'Halaman {n}, {sura}, {juz}', wordLabel: 'Perkataan {w} ayat {a}, {sura}', endLabel: 'Akhir ayat {a}, {sura}', bookmarkPage: 'Tanda halaman {n}', unbookmarkPage: 'Buang tanda halaman {n}', showTools: 'Tunjukkan alat mushaf',
    listen: 'Dengar', pause: 'Jeda', stopListen: 'Hentikan bacaan', masahif: 'Mushaf', teaching: 'Muallim', memorize: 'Hafazan', search: 'Cari', modePage: 'Halaman mushaf', modeAyah: 'Ayat demi ayat', prevPage: 'Halaman sebelumnya', nextPage: 'Halaman seterusnya', goToPage: 'Pergi ke halaman',
    aboutMushaf: 'Tentang mushaf ini', aboutSource: 'Daripada mushaf imbasan di laman Kompleks Percetakan Al-Quran Raja Fahd', aboutNone: 'Fail terbitan Kompleks tiada halaman pengenalan untuk cetakan ini.', print1439: 'Mushaf Madinah, cetakan 1439 H', print1422: 'Mushaf Madinah, cetakan 1422 H', print1405: 'Mushaf Madinah, cetakan 1405 H',
    otherRiwayat: 'Riwayat lain', textMode: 'Teks mushaf tanpa halaman', textModeNote: 'Teks Kompleks dengan fonnya, mengalir seperti buku', chosen: 'Mushaf yang anda baca sekarang', choose: 'Pilih {name}', pagesFrom: 'Fon halaman daripada', noPages: 'Halaman cetakan ini tidak dapat dicapai sekarang. Teks Kompleks dipaparkan dengan fonnya.', headerNote: 'Nama surah dengan fon Kompleks; kepala surah cetakan ini tiada dalam fail terbitannya.',
    tajweedOff: 'Tanpa warna', tajweedOffNote: 'Teks satu warna', marifa: 'Pewarnaan Dar al-Maarifa', marifaNote: 'Warna fon berwarna Kompleks seadanya', simple: 'Pewarnaan ringkas', simpleNote: 'Empat warna untuk hukum utama', colourKey: 'Petunjuk warna', keyNote: 'Warna datang daripada fon cetakan ini. Fon berbeza dari segi tulisan, bukan bacaan.', tajweedOnly1439: 'Pewarnaan hanya dalam cetakan 1439 H.',
    paper: 'Warna kertas', paperWhite: 'Putih', paperCream: 'Krim', paperSepia: 'Gading', paperNight: 'Malam', fallback: 'Halaman ini tidak dapat dilukis dengan fonnya, jadi ini teks Kompleks bagi ayat-ayatnya.', loading: 'Membuka halaman…',
    hiddenWord: 'Perkataan tersembunyi, ketik untuk membukanya',
    riwayaHafs: 'Riwayat Hafs daripada ‘Asim',
    tajweed: 'Tajwid',
    headerLabel: 'Surah {name}',
  }),
  tr: machine(en, {
    back: 'Sure listesine dön', pageN: 'Sayfa {n}', pageLabel: 'Sayfa {n}, {sura}, {juz}', wordLabel: '{a}. ayetin {w}. kelimesi, {sura}', endLabel: '{a}. ayetin sonu, {sura}', headerLabel: '{name} Suresi', bookmarkPage: '{n}. sayfaya işaret koy', unbookmarkPage: '{n}. sayfadaki işareti kaldır', showTools: 'Mushaf araçlarını göster',
    listen: 'Dinle', pause: 'Duraklat', stopListen: 'Tilaveti durdur', masahif: 'Mushaflar', tajweed: 'Tecvid', teaching: 'Muallim', memorize: 'Ezber', search: 'Ara', modePage: 'Mushaf sayfası', modeAyah: 'Ayet ayet', prevPage: 'Önceki sayfa', nextPage: 'Sonraki sayfa', goToPage: 'Sayfaya git',
    aboutMushaf: 'Bu mushaf hakkında', aboutSource: 'Kral Fahd Kur’an Basım Kompleksi’nin sitesindeki taranmış mushaftan', aboutNone: 'Kompleksin yayımlanan dosyalarında bu baskının tanıtım sayfası yok.', riwayaHafs: 'Hafs an Âsım', print1439: 'Medine Mushafı, 1439 H baskısı', print1422: 'Medine Mushafı, 1422 H baskısı', print1405: 'Medine Mushafı, 1405 H baskısı',
    otherRiwayat: 'Diğer rivayetler', textMode: 'Sayfasız mushaf metni', textModeNote: 'Kompleksin metni kendi yazı tipiyle, kitap gibi akar', chosen: 'Şu an okuduğunuz mushaf', choose: '{name} seç', pagesFrom: 'Sayfa yazı tipleri:', noPages: 'Bu baskının sayfalarına şu an ulaşılamıyor. Kompleksin metni kendi yazı tipiyle gösteriliyor.', headerNote: 'Sure adı Kompleksin yazı tipiyle; bu baskının sure başlığı yayımlanan dosyalarında yok.',
    tajweedOff: 'Renksiz', tajweedOffNote: 'Metin tek renk', marifa: 'Dâru’l-Ma‘rife renklendirmesi', marifaNote: 'Kompleksin renkli yazı tipinin renkleri olduğu gibi', simple: 'Sade renklendirme', simpleNote: 'Ana kurallar için dört renk', colourKey: 'Renk anahtarı', keyNote: 'Renkler bu baskının kendi yazı tipinden. Yazı tipleri imlada farklıdır, okunuşta değil.', tajweedOnly1439: 'Renklendirme yalnızca 1439 H baskısında.',
    paper: 'Kâğıt rengi', paperWhite: 'Beyaz', paperCream: 'Krem', paperSepia: 'Fildişi', paperNight: 'Gece', fallback: 'Bu sayfa kendi yazı tipiyle çizilemedi; bu, ayetlerinin Kompleks metnidir.', loading: 'Sayfa açılıyor…',
    hiddenWord: 'Gizli kelime, açmak için dokunun',
  }),
  fr: machine(en, {
    back: 'Retour aux sourates', pageN: 'Page {n}', pageLabel: 'Page {n}, {sura}, {juz}', wordLabel: 'Mot {w} du verset {a}, {sura}', endLabel: 'Fin du verset {a}, {sura}', headerLabel: 'Sourate {name}', bookmarkPage: 'Marquer la page {n}', unbookmarkPage: 'Retirer le marque-page de la page {n}', showTools: 'Afficher les outils du Mushaf',
    listen: 'Écouter', pause: 'Pause', stopListen: 'Arrêter la récitation', masahif: 'Mushafs', teaching: 'Enseignement', memorize: 'Mémoriser', search: 'Rechercher', modePage: 'Page du Mushaf', modeAyah: 'Verset par verset', prevPage: 'Page précédente', nextPage: 'Page suivante', goToPage: 'Aller à la page',
    aboutMushaf: 'À propos de ce Mushaf', aboutSource: 'Du Mushaf imprimé, numérisé sur le site du Complexe du Roi Fahd pour l’impression du Noble Coran', aboutNone: 'Les fichiers publiés du Complexe n’ont pas de page de présentation pour cette édition.', print1439: 'Mushaf de Médine, édition 1439 H', print1422: 'Mushaf de Médine, édition 1422 H', print1405: 'Mushaf de Médine, édition 1405 H',
    otherRiwayat: 'Autres riwayat', textMode: 'Texte du Mushaf sans pages', textModeNote: 'Le texte du Complexe dans sa police, continu comme un livre', chosen: 'Le Mushaf que vous lisez', choose: 'Choisir {name}', pagesFrom: 'Polices des pages :', noPages: 'Les pages de cette édition sont inaccessibles pour l’instant. Le texte du Complexe est affiché dans sa police.', headerNote: 'Le nom de la sourate dans la police du Complexe ; l’en-tête de cette édition n’est pas dans ses fichiers publiés.',
    tajweedOff: 'Sans couleurs', tajweedOffNote: 'Le texte d’une seule couleur', marifa: 'Coloration Dar al-Maarifa', marifaNote: 'Les couleurs de la police colorée du Complexe, telles quelles', simple: 'Coloration simplifiée', simpleNote: 'Quatre couleurs pour les règles principales', colourKey: 'Légende des couleurs', keyNote: 'Les couleurs viennent de la police de cette édition. Les polices diffèrent par l’écriture, non par la lecture.', tajweedOnly1439: 'La coloration n’existe que dans l’édition 1439 H.',
    paper: 'Couleur du papier', paperWhite: 'Blanc', paperCream: 'Crème', paperSepia: 'Ivoire', paperNight: 'Nuit', fallback: 'Cette page n’a pas pu être dessinée dans sa police ; voici le texte du Complexe pour ses versets.', loading: 'Ouverture de la page…',
    tajweed: 'Tajwîd',
    riwayaHafs: 'Riwaya de Hafs ‘an ‘Asim',
    hiddenWord: 'Mot masqué, touchez pour le révéler',
  }),
  es: machine(en, {
    back: 'Volver a las suras', pageN: 'Página {n}', pageLabel: 'Página {n}, {sura}, {juz}', wordLabel: 'Palabra {w} de la aleya {a}, {sura}', endLabel: 'Fin de la aleya {a}, {sura}', headerLabel: 'Sura {name}', bookmarkPage: 'Marcar la página {n}', unbookmarkPage: 'Quitar la marca de la página {n}', showTools: 'Mostrar las herramientas del Mushaf',
    listen: 'Escuchar', pause: 'Pausa', stopListen: 'Detener la recitación', masahif: 'Mushafs', teaching: 'Enseñanza', memorize: 'Memorizar', search: 'Buscar', modePage: 'Página del Mushaf', modeAyah: 'Aleya por aleya', prevPage: 'Página anterior', nextPage: 'Página siguiente', goToPage: 'Ir a la página',
    aboutMushaf: 'Sobre este Mushaf', aboutSource: 'Del Mushaf impreso, digitalizado en el sitio del Complejo del Rey Fahd para la Impresión del Noble Corán', aboutNone: 'Los archivos publicados del Complejo no tienen página de presentación para esta edición.', print1439: 'Mushaf de Medina, edición 1439 H', print1422: 'Mushaf de Medina, edición 1422 H', print1405: 'Mushaf de Medina, edición 1405 H',
    otherRiwayat: 'Otras riwayat', textMode: 'Texto del Mushaf sin páginas', textModeNote: 'El texto del Complejo en su fuente, continuo como un libro', chosen: 'El Mushaf que estás leyendo', choose: 'Elegir {name}', pagesFrom: 'Fuentes de las páginas:', noPages: 'Las páginas de esta edición no se pueden obtener ahora. Se muestra el texto del Complejo en su fuente.', headerNote: 'El nombre de la sura en la fuente del Complejo; el encabezado de esta edición no está en sus archivos publicados.',
    tajweedOff: 'Sin colores', tajweedOffNote: 'El texto en un solo color', marifa: 'Coloración Dar al-Maarifa', marifaNote: 'Los colores de la fuente en color del Complejo, tal cual', simple: 'Coloración simplificada', simpleNote: 'Cuatro colores para las reglas principales', colourKey: 'Clave de colores', keyNote: 'Los colores vienen de la fuente de esta edición. Las fuentes difieren en la escritura, no en la lectura.', tajweedOnly1439: 'La coloración solo está en la edición 1439 H.',
    paper: 'Color del papel', paperWhite: 'Blanco', paperCream: 'Crema', paperSepia: 'Marfil', paperNight: 'Noche', fallback: 'Esta página no se pudo dibujar en su fuente; este es el texto del Complejo de sus aleyas.', loading: 'Abriendo la página…',
    tajweed: 'Tajwid',
    riwayaHafs: 'Riwaya de Hafs ‘an ‘Asim',
    hiddenWord: 'Palabra oculta, tócala para revelarla',
  }),
  bn: machine(en, {
    back: 'সূরার তালিকায় ফিরুন', pageN: 'পৃষ্ঠা {n}', pageLabel: 'পৃষ্ঠা {n}, {sura}, {juz}', wordLabel: 'আয়াত {a}-এর শব্দ {w}, {sura}', endLabel: 'আয়াত {a}-এর শেষ, {sura}', headerLabel: 'সূরা {name}', bookmarkPage: 'পৃষ্ঠা {n} চিহ্নিত করুন', unbookmarkPage: 'পৃষ্ঠা {n} থেকে চিহ্ন সরান', showTools: 'মুসহাফের সরঞ্জাম দেখান',
    listen: 'শুনুন', pause: 'বিরতি', stopListen: 'তিলাওয়াত থামান', masahif: 'মুসহাফসমূহ', tajweed: 'তাজবীদ', teaching: 'মুআল্লিম', memorize: 'হিফজ', search: 'খুঁজুন', modePage: 'মুসহাফের পৃষ্ঠা', modeAyah: 'আয়াত আয়াত করে', prevPage: 'আগের পৃষ্ঠা', nextPage: 'পরের পৃষ্ঠা', goToPage: 'পৃষ্ঠায় যান',
    aboutMushaf: 'এই মুসহাফ সম্পর্কে', aboutSource: 'বাদশাহ ফাহাদ কুরআন মুদ্রণ কমপ্লেক্সের ওয়েবসাইটে মুদ্রিত মুসহাফের ছবি থেকে', aboutNone: 'কমপ্লেক্সের প্রকাশিত ফাইলে এই সংস্করণের পরিচিতি পৃষ্ঠা নেই।', riwayaHafs: 'হাফস আন আসিম', print1439: 'মদিনা মুসহাফ, ১৪৩৯ হিজরি সংস্করণ', print1422: 'মদিনা মুসহাফ, ১৪২২ হিজরি সংস্করণ', print1405: 'মদিনা মুসহাফ, ১৪০৫ হিজরি সংস্করণ',
    otherRiwayat: 'অন্যান্য রিওয়ায়াত', textMode: 'পৃষ্ঠা ছাড়া মুসহাফের পাঠ', textModeNote: 'কমপ্লেক্সের পাঠ তার ফন্টে, বইয়ের মতো', chosen: 'আপনি এখন যে মুসহাফে পড়ছেন', choose: '{name} বেছে নিন', pagesFrom: 'পৃষ্ঠার ফন্ট:', noPages: 'এই সংস্করণের পৃষ্ঠা এখন পাওয়া যাচ্ছে না। কমপ্লেক্সের পাঠ তার ফন্টে দেখানো হচ্ছে।', headerNote: 'সূরার নাম কমপ্লেক্সের ফন্টে; এই সংস্করণের শিরোনাম তার প্রকাশিত ফাইলে নেই।',
    tajweedOff: 'রং ছাড়া', tajweedOffNote: 'এক রঙের পাঠ', marifa: 'দারুল মারিফা রঙ', marifaNote: 'কমপ্লেক্সের রঙিন ফন্টের রং যেমন আছে', simple: 'সরল রঙ', simpleNote: 'প্রধান নিয়মের জন্য চারটি রং', colourKey: 'রঙের নির্দেশিকা', keyNote: 'রংগুলো এই সংস্করণের ফন্ট থেকে। ফন্টের পার্থক্য লিখনে, পাঠে নয়।', tajweedOnly1439: 'রঙ শুধু ১৪৩৯ হিজরি সংস্করণে।',
    paper: 'কাগজের রং', paperWhite: 'সাদা', paperCream: 'ক্রিম', paperSepia: 'হাতির দাঁত', paperNight: 'রাত', fallback: 'এই পৃষ্ঠা তার ফন্টে আঁকা যায়নি, তাই এটি এর আয়াতগুলোর কমপ্লেক্সের পাঠ।', loading: 'পৃষ্ঠা খুলছে…',
    hiddenWord: 'লুকানো শব্দ, প্রকাশ করতে ছুঁয়ে দিন',
  }),
  hi: machine(en, {
    back: 'सूरतों की सूची पर वापस', pageN: 'पृष्ठ {n}', pageLabel: 'पृष्ठ {n}, {sura}, {juz}', wordLabel: 'आयत {a} का शब्द {w}, {sura}', endLabel: 'आयत {a} का अंत, {sura}', headerLabel: 'सूरह {name}', bookmarkPage: 'पृष्ठ {n} पर निशान लगाएँ', unbookmarkPage: 'पृष्ठ {n} से निशान हटाएँ', showTools: 'मुसहफ़ के औज़ार दिखाएँ',
    listen: 'सुनें', pause: 'रोकें', stopListen: 'तिलावत बंद करें', masahif: 'मुसहफ़', tajweed: 'तजवीद', teaching: 'मुअल्लिम', memorize: 'हिफ़्ज़', search: 'खोजें', modePage: 'मुसहफ़ का पृष्ठ', modeAyah: 'आयत दर आयत', prevPage: 'पिछला पृष्ठ', nextPage: 'अगला पृष्ठ', goToPage: 'पृष्ठ पर जाएँ',
    aboutMushaf: 'इस मुसहफ़ के बारे में', aboutSource: 'किंग फ़हद क़ुरआन मुद्रण कॉम्प्लेक्स की वेबसाइट पर छपे मुसहफ़ की तस्वीरों से', aboutNone: 'कॉम्प्लेक्स की प्रकाशित फ़ाइलों में इस संस्करण का परिचय पृष्ठ नहीं है।', riwayaHafs: 'हफ़्स अन आसिम', print1439: 'मदीना मुसहफ़, 1439 हि. संस्करण', print1422: 'मदीना मुसहफ़, 1422 हि. संस्करण', print1405: 'मदीना मुसहफ़, 1405 हि. संस्करण',
    otherRiwayat: 'अन्य रिवायतें', textMode: 'पृष्ठों के बिना मुसहफ़ का पाठ', textModeNote: 'कॉम्प्लेक्स का पाठ उसके फ़ॉन्ट में, किताब की तरह', chosen: 'जिस मुसहफ़ में आप अभी पढ़ रहे हैं', choose: '{name} चुनें', pagesFrom: 'पृष्ठों के फ़ॉन्ट:', noPages: 'इस संस्करण के पृष्ठ अभी उपलब्ध नहीं। कॉम्प्लेक्स का पाठ उसके फ़ॉन्ट में दिखाया गया है।', headerNote: 'सूरह का नाम कॉम्प्लेक्स के फ़ॉन्ट में; इस संस्करण का शीर्षक उसकी प्रकाशित फ़ाइलों में नहीं।',
    tajweedOff: 'बिना रंग', tajweedOffNote: 'पाठ एक रंग में', marifa: 'दारुल मारिफ़ा रंग', marifaNote: 'कॉम्प्लेक्स के रंगीन फ़ॉन्ट के रंग जैसे हैं', simple: 'सरल रंग', simpleNote: 'मुख्य नियमों के लिए चार रंग', colourKey: 'रंगों की कुंजी', keyNote: 'रंग इसी संस्करण के फ़ॉन्ट से हैं। फ़ॉन्ट लिपि में भिन्न हैं, क़िराअत में नहीं।', tajweedOnly1439: 'रंग केवल 1439 हि. संस्करण में।',
    paper: 'काग़ज़ का रंग', paperWhite: 'सफ़ेद', paperCream: 'क्रीम', paperSepia: 'हाथीदाँत', paperNight: 'रात', fallback: 'यह पृष्ठ अपने फ़ॉन्ट में नहीं बन सका, इसलिए यह इसकी आयतों का कॉम्प्लेक्स वाला पाठ है।', loading: 'पृष्ठ खुल रहा है…',
    hiddenWord: 'छिपा हुआ शब्द, खोलने के लिए छुएँ',
  }),
}
export const MUSHAF: Record<Lang, MushafStrings> = withPacks<MushafStrings>('web/src/quran/mushaf/strings.ts#MUSHAF', MUSHAF_BASE)

// Memorisation, search, offline and transliteration (add-on 0072-add130 §1: 1, 2, 6, 7), as designed in v130.
export type MoreStrings = {
  levelWord: string
  levelLine: string
  levelAyah: string
  hideBy: string
  showAll: string
  done: string
  reciteHint: string
  howWas: string
  howNote: string
  again: string
  hard: string
  good: string
  easy: string
  nextOn: string
  fsrsNote: string
  plan: string
  planIntro: string
  dueToday: string
  upcoming: string
  planEmpty: string
  planNote: string
  pageItem: string
  dueLine: string
  review: string
  hideLine: string
  remove: string
  searchTitle: string
  byWord: string
  byRoot: string
  searchHint: string
  results: string
  noResults: string
  rootMissing: string
  textFrom: string
  offline: string
  download: string
  downloading: string
  onDevice: string
  deleteIt: string
  deleteConfirm: string
  sizeNote: string
  translit: string
  translitSource: string
}
const moreAr: MoreStrings = {
  levelWord: 'كلمة', levelLine: 'سطر', levelAyah: 'آية', hideBy: 'الكشف', showAll: 'أظهر الكل', done: 'انتهيت', reciteHint: 'سمّع من حفظك، واضغط الكلمة لتكشفها',
  howWas: 'كيف كان تسميعك؟', howNote: 'اختيارك يحدد موعد مراجعتها القادمة', again: 'أحتاج إعادتها', hard: 'بصعوبة', good: 'حفظتها', easy: 'بسهولة', nextOn: 'المراجعة {date}',
  fsrsNote: 'المواعيد بطريقة التكرار المتباعد.', plan: 'مراجعة الحفظ', planIntro: 'ما حفظته يعود إليك في وقته، قبل أن يُنسى.', dueToday: 'للمراجعة اليوم', upcoming: 'القادم',
  planEmpty: 'لا شيء في خطتك بعد. افتح صفحة واضغط عليها، ثم اختر «الحفظ».', planNote: 'خطتك على جهازك وحده. وموعد المراجعة يظهر هنا وفي أعلى المصحف، بلا إشعارات.', pageItem: 'صفحة {n}، {sura}',
  dueLine: 'حان موعد مراجعة صفحة {n}', review: 'راجِع', hideLine: 'أخفِ هذا السطر', remove: 'أزل من الخطة',
  searchTitle: 'البحث في القرآن', byWord: 'الكلمة', byRoot: 'الجذر', searchHint: 'اكتب كلمة من القرآن', results: 'المواضع: {n}', noResults: 'لا موضع لهذه الكلمة.',
  rootMissing: 'البحث بالجذر ينتظر بيانات الجذور من مصدرها، ولم تصل بعد.', textFrom: 'النص من ملف مجمع الملك فهد، رواية حفص',
  offline: 'بلا إنترنت', download: 'نزّل ({size})', downloading: 'يُنزَّل… صفحة {n} من ٦٠٤', onDevice: 'على جهازك', deleteIt: 'احذف', deleteConfirm: 'هل تحذف {name} من جهازك؟ تبقى تقرؤها مع الإنترنت كما كانت.',
  sizeNote: 'الحجم لخطوط صفحات الطبعة الـ٦٠٤ كما هي على خادم مصدرها. وكلمات الصفحات تُجدَّد كل ستة أيام مع الاتصال.',
  translit: 'النطق اللاتيني تحت الآية', translitSource: 'من مؤسسة القرآن، يُعرض كما جاء. والنص العربي فوقه دائمًا.',
}
const moreEn: MoreStrings = {
  levelWord: 'Word', levelLine: 'Line', levelAyah: 'Ayah', hideBy: 'Reveal by', showAll: 'Show all', done: 'Done', reciteHint: 'Recite from memory, and tap a word to reveal it',
  howWas: 'How was your recitation?', howNote: 'Your choice sets its next review', again: 'Need to repeat', hard: 'With difficulty', good: 'Memorized', easy: 'With ease', nextOn: 'Review {date}',
  fsrsNote: 'Dates by spaced repetition, from an open-source library', plan: 'My plan', planIntro: 'What you memorized comes back to you in time, before it is forgotten.', dueToday: 'To review today', upcoming: 'Coming',
  planEmpty: 'Nothing in your plan yet. Open a page, then «Memorize».', planNote: 'Your plan stays on this device. The review date shows here and at the top of the mushaf, with no notifications.', pageItem: 'Page {n}, {sura}',
  dueLine: 'Page {n} is due for review', review: 'Review', hideLine: 'Hide this line', remove: 'Remove from the plan',
  searchTitle: 'Search the Quran', byWord: 'Word', byRoot: 'Root', searchHint: 'Type a word of the Quran (in Arabic)', results: '{n} places', noResults: 'No place for this word.',
  rootMissing: 'Search by root waits for the roots data from its source; it has not arrived yet.', textFrom: 'The text is from the King Fahd Complex’s file, Hafs',
  offline: 'Offline', download: 'Download ({size})', downloading: 'Downloading… page {n} of 604', onDevice: 'On this device', deleteIt: 'Delete', deleteConfirm: 'Delete {name} from this device? You can still read it online as before.',
  sizeNote: 'The size of the print’s 604 page fonts as on their source’s server. The pages’ words are renewed every six days when online.',
  translit: 'Transliteration under the ayah', translitSource: 'From Quran Foundation, shown as it comes. The Arabic is always above it.',
}
const MORE_BASE: Record<BaseLang, MoreStrings> = {
  ar: moreAr,
  en: moreEn,
  ur: { ...moreEn, levelWord: 'لفظ', levelLine: 'سطر', levelAyah: 'آیت', hideBy: 'ظاہر کرنا', showAll: 'سب دکھائیں', done: 'مکمل', reciteHint: 'یاد سے سنائیں، اور لفظ کو چھو کر ظاہر کریں', howWas: 'آپ کا سنانا کیسا رہا؟', howNote: 'آپ کا انتخاب اگلی دہرائی کا وقت طے کرتا ہے', again: 'دوبارہ چاہیے', hard: 'مشکل سے', good: 'یاد ہے', easy: 'آسانی سے', nextOn: 'دہرائی {date}', fsrsNote: 'اوقات وقفے وقفے سے دہرائی کے طریقے سے، اوپن سورس لائبریری سے', plan: 'میرا منصوبہ', planIntro: 'جو آپ نے یاد کیا وہ بھولنے سے پہلے وقت پر لوٹتا ہے۔', dueToday: 'آج دہرائی کے لیے', upcoming: 'آنے والا', planEmpty: 'ابھی منصوبے میں کچھ نہیں۔ کوئی صفحہ کھولیں، پھر «حفظ»۔', planNote: 'آپ کا منصوبہ صرف اسی آلے پر ہے۔ دہرائی کا وقت یہیں اور مصحف کے اوپر نظر آتا ہے، بغیر اطلاعات کے۔', pageItem: 'صفحہ {n}، {sura}', dueLine: 'صفحہ {n} کی دہرائی کا وقت ہے', review: 'دہرائیں', hideLine: 'یہ سطر چھپائیں', remove: 'منصوبے سے ہٹائیں', searchTitle: 'قرآن میں تلاش', byWord: 'لفظ', byRoot: 'مادہ', searchHint: 'قرآن کا کوئی لفظ لکھیں', results: '{n} مقامات', noResults: 'اس لفظ کا کوئی مقام نہیں۔', rootMissing: 'مادے سے تلاش مادوں کے ڈیٹا کی منتظر ہے، جو ابھی نہیں پہنچا۔', textFrom: 'متن مجمع ملک فہد کی فائل سے، روایت حفص', offline: 'بغیر انٹرنیٹ', download: 'ڈاؤن لوڈ ({size})', downloading: 'ڈاؤن لوڈ… صفحہ {n} از ۶۰۴', onDevice: 'آپ کے آلے پر', deleteIt: 'حذف کریں', deleteConfirm: '{name} اس آلے سے حذف کریں؟ انٹرنیٹ کے ساتھ پہلے کی طرح پڑھ سکیں گے۔', sizeNote: 'طباعت کے ۶۰۴ صفحات کے خطوط کا حجم، جیسا ان کے ماخذ کے سرور پر ہے۔ صفحات کے الفاظ رابطے کے ساتھ ہر چھ دن بعد تازہ ہوتے ہیں۔', translit: 'آیت کے نیچے لاطینی تلفظ', translitSource: 'Quran Foundation سے، جیسا آیا۔ عربی متن ہمیشہ اوپر۔' },
  id: { ...moreEn, levelWord: 'Kata', levelLine: 'Baris', levelAyah: 'Ayat', hideBy: 'Buka per', showAll: 'Tampilkan semua', done: 'Selesai', reciteHint: 'Bacakan dari hafalan Anda, ketuk kata untuk membukanya', howWas: 'Bagaimana hafalan Anda?', howNote: 'Pilihan Anda menentukan pengulangan berikutnya', again: 'Perlu diulang', hard: 'Dengan susah payah', good: 'Hafal', easy: 'Dengan mudah', nextOn: 'Ulang {date}', fsrsNote: 'Jadwal dengan pengulangan berjarak, dari pustaka sumber terbuka', plan: 'Rencanaku', planIntro: 'Hafalan Anda kembali tepat waktu, sebelum terlupa.', dueToday: 'Diulang hari ini', upcoming: 'Mendatang', planEmpty: 'Belum ada dalam rencana. Buka halaman, lalu «Hafalan».', planNote: 'Rencana Anda hanya di perangkat ini. Jadwal pengulangan tampil di sini dan di bagian atas mushaf, tanpa notifikasi.', pageItem: 'Halaman {n}, {sura}', dueLine: 'Saatnya mengulang halaman {n}', review: 'Ulangi', hideLine: 'Sembunyikan baris ini', remove: 'Hapus dari rencana', searchTitle: 'Cari dalam Al-Qur’an', byWord: 'Kata', byRoot: 'Akar', searchHint: 'Tulis kata dari Al-Qur’an (huruf Arab)', results: '{n} tempat', noResults: 'Tidak ada tempat untuk kata ini.', rootMissing: 'Pencarian akar menunggu data akar dari sumbernya, yang belum tiba.', textFrom: 'Teks dari berkas Kompleks Raja Fahd, Hafs', offline: 'Luring', download: 'Unduh ({size})', downloading: 'Mengunduh… halaman {n} dari 604', onDevice: 'Di perangkat ini', deleteIt: 'Hapus', deleteConfirm: 'Hapus {name} dari perangkat ini? Tetap bisa dibaca daring.', sizeNote: 'Ukuran fon 604 halaman cetakan ini, sebagaimana di server sumbernya. Kata-kata halaman diperbarui setiap enam hari saat daring.', translit: 'Transliterasi di bawah ayat', translitSource: 'Dari Quran Foundation, apa adanya. Teks Arab selalu di atasnya.' },
  ms: { ...moreEn, levelWord: 'Perkataan', levelLine: 'Baris', levelAyah: 'Ayat', hideBy: 'Buka ikut', showAll: 'Tunjuk semua', done: 'Selesai', reciteHint: 'Baca dari ingatan, sentuh perkataan untuk membukanya', howWas: 'Bagaimana bacaan hafazan anda?', howNote: 'Pilihan anda menentukan ulangan seterusnya', again: 'Perlu diulang', hard: 'Dengan susah payah', good: 'Hafal', easy: 'Dengan mudah', nextOn: 'Ulang {date}', fsrsNote: 'Jadual dengan ulangan berjarak, daripada pustaka sumber terbuka', plan: 'Rancangan saya', planIntro: 'Hafazan anda kembali pada masanya, sebelum dilupakan.', dueToday: 'Ulang hari ini', upcoming: 'Akan datang', planEmpty: 'Tiada lagi dalam rancangan. Buka halaman, kemudian «Hafazan».', planNote: 'Rancangan anda hanya di peranti ini. Jadual ulangan dipaparkan di sini dan di bahagian atas mushaf, tanpa pemberitahuan.', pageItem: 'Halaman {n}, {sura}', dueLine: 'Masa mengulang halaman {n}', review: 'Ulang', hideLine: 'Sembunyikan baris ini', remove: 'Buang daripada rancangan', searchTitle: 'Cari dalam Al-Quran', byWord: 'Perkataan', byRoot: 'Akar', searchHint: 'Tulis perkataan Al-Quran (huruf Arab)', results: '{n} tempat', noResults: 'Tiada tempat untuk perkataan ini.', rootMissing: 'Carian akar menunggu data akar daripada sumbernya, yang belum tiba.', textFrom: 'Teks daripada fail Kompleks Raja Fahd, Hafs', offline: 'Luar talian', download: 'Muat turun ({size})', downloading: 'Memuat turun… halaman {n} daripada 604', onDevice: 'Di peranti ini', deleteIt: 'Padam', deleteConfirm: 'Padam {name} daripada peranti ini? Masih boleh dibaca dalam talian.', sizeNote: 'Saiz fon 604 halaman cetakan ini, seperti di pelayan sumbernya. Perkataan halaman diperbaharui setiap enam hari apabila dalam talian.', translit: 'Transliterasi di bawah ayat', translitSource: 'Daripada Quran Foundation, seadanya. Teks Arab sentiasa di atasnya.' },
  tr: { ...moreEn, levelWord: 'Kelime', levelLine: 'Satır', levelAyah: 'Ayet', hideBy: 'Açma', showAll: 'Hepsini göster', done: 'Bitti', reciteHint: 'Ezberden okuyun, kelimeye dokunarak açın', howWas: 'Okumanız nasıldı?', howNote: 'Seçiminiz bir sonraki tekrarı belirler', again: 'Tekrar gerek', hard: 'Zorlukla', good: 'Ezberledim', easy: 'Kolayca', nextOn: 'Tekrar {date}', fsrsNote: 'Tarihler aralıklı tekrar yöntemiyle, açık kaynak bir kütüphaneden', plan: 'Planım', planIntro: 'Ezberledikleriniz unutulmadan vaktinde size döner.', dueToday: 'Bugün tekrar', upcoming: 'Yaklaşan', planEmpty: 'Planınızda henüz bir şey yok. Bir sayfa açın, sonra «Ezber».', planNote: 'Planınız yalnızca bu cihazda. Tekrar vakti burada ve mushafın üstünde görünür, bildirim olmadan.', pageItem: 'Sayfa {n}, {sura}', dueLine: '{n}. sayfanın tekrar vakti', review: 'Tekrar et', hideLine: 'Bu satırı gizle', remove: 'Plandan çıkar', searchTitle: 'Kur’an’da ara', byWord: 'Kelime', byRoot: 'Kök', searchHint: 'Kur’an’dan bir kelime yazın (Arapça)', results: '{n} yer', noResults: 'Bu kelime için yer yok.', rootMissing: 'Kökle arama, kaynağından kök verisini bekliyor; veri henüz gelmedi.', textFrom: 'Metin Kral Fahd Kompleksi’nin dosyasından, Hafs', offline: 'Çevrimdışı', download: 'İndir ({size})', downloading: 'İndiriliyor… sayfa {n} / 604', onDevice: 'Bu cihazda', deleteIt: 'Sil', deleteConfirm: '{name} bu cihazdan silinsin mi? İnternetle okumaya devam edebilirsiniz.', sizeNote: 'Baskının 604 sayfa yazı tipinin, kaynağının sunucusundaki boyutu. Sayfa kelimeleri çevrimiçiyken altı günde bir yenilenir.', translit: 'Ayetin altında Latin okunuş', translitSource: 'Quran Foundation’dan, geldiği gibi. Arapça metin her zaman üstte.' },
  fr: { ...moreEn, levelWord: 'Mot', levelLine: 'Ligne', levelAyah: 'Verset', hideBy: 'Révéler par', showAll: 'Tout afficher', done: 'Terminé', reciteHint: 'Récitez de mémoire, touchez un mot pour le révéler', howWas: 'Comment s’est passée votre récitation ?', howNote: 'Votre choix fixe sa prochaine révision', again: 'À reprendre', hard: 'Avec difficulté', good: 'Mémorisé', easy: 'Avec aisance', nextOn: 'Révision {date}', fsrsNote: 'Dates par répétition espacée, d’une bibliothèque libre', plan: 'Mon plan', planIntro: 'Ce que vous avez mémorisé revient à temps, avant l’oubli.', dueToday: 'À réviser aujourd’hui', upcoming: 'À venir', planEmpty: 'Rien dans votre plan. Ouvrez une page, puis «Mémoriser».', planNote: 'Votre plan reste sur cet appareil seulement. La date de révision s’affiche ici et en haut du Mushaf, sans notifications.', pageItem: 'Page {n}, {sura}', dueLine: 'La page {n} est à réviser', review: 'Réviser', hideLine: 'Masquer cette ligne', remove: 'Retirer du plan', searchTitle: 'Rechercher dans le Coran', byWord: 'Mot', byRoot: 'Racine', searchHint: 'Écrivez un mot du Coran (en arabe)', results: '{n} occurrences', noResults: 'Aucune occurrence pour ce mot.', rootMissing: 'La recherche par racine attend les données des racines de leur source ; elles ne sont pas encore arrivées.', textFrom: 'Le texte vient du fichier du Complexe du Roi Fahd, riwaya de Hafs', offline: 'Hors ligne', download: 'Télécharger ({size})', downloading: 'Téléchargement… page {n} sur 604', onDevice: 'Sur cet appareil', deleteIt: 'Supprimer', deleteConfirm: 'Supprimer {name} de cet appareil ? Vous pourrez le lire en ligne.', sizeNote: 'La taille des polices des 604 pages de l’édition, telles qu’elles sont sur le serveur de leur source. Les mots des pages sont renouvelés tous les six jours en ligne.', translit: 'Translittération sous le verset', translitSource: 'De Quran Foundation, tel quel. L’arabe est toujours au-dessus.' },
  es: { ...moreEn, levelWord: 'Palabra', levelLine: 'Línea', levelAyah: 'Aleya', hideBy: 'Revelar por', showAll: 'Mostrar todo', done: 'Hecho', reciteHint: 'Recita de memoria y toca una palabra para revelarla', howWas: '¿Cómo fue tu recitación?', howNote: 'Tu elección fija su próximo repaso', again: 'Necesito repetirla', hard: 'Con dificultad', good: 'Memorizada', easy: 'Con facilidad', nextOn: 'Repaso {date}', fsrsNote: 'Fechas por repetición espaciada, de una biblioteca de código abierto', plan: 'Mi plan', planIntro: 'Lo que memorizaste vuelve a tiempo, antes de olvidarse.', dueToday: 'Para repasar hoy', upcoming: 'Próximo', planEmpty: 'Nada en tu plan todavía. Abre una página y luego «Memorizar».', planNote: 'Tu plan queda solo en este dispositivo. La fecha de repaso aparece aquí y en la parte superior del Mushaf, sin notificaciones.', pageItem: 'Página {n}, {sura}', dueLine: 'Toca repasar la página {n}', review: 'Repasar', hideLine: 'Ocultar esta línea', remove: 'Quitar del plan', searchTitle: 'Buscar en el Corán', byWord: 'Palabra', byRoot: 'Raíz', searchHint: 'Escribe una palabra del Corán (en árabe)', results: '{n} lugares', noResults: 'Ningún lugar para esta palabra.', rootMissing: 'La búsqueda por raíz espera los datos de raíces de su fuente; aún no han llegado.', textFrom: 'El texto es del archivo del Complejo del Rey Fahd, narración de Hafs', offline: 'Sin conexión', download: 'Descargar ({size})', downloading: 'Descargando… página {n} de 604', onDevice: 'En este dispositivo', deleteIt: 'Borrar', deleteConfirm: '¿Borrar {name} de este dispositivo? Podrás leerlo en línea.', sizeNote: 'El tamaño de las fuentes de las 604 páginas de la edición, tal como están en el servidor de su fuente. Las palabras de las páginas se renuevan cada seis días en línea.', translit: 'Transliteración bajo la aleya', translitSource: 'De Quran Foundation, tal cual. El árabe siempre está encima.' },
  bn: { ...moreEn, levelWord: 'শব্দ', levelLine: 'লাইন', levelAyah: 'আয়াত', hideBy: 'প্রকাশ', showAll: 'সব দেখান', done: 'শেষ', reciteHint: 'মুখস্থ থেকে পড়ুন, শব্দ ছুঁয়ে প্রকাশ করুন', howWas: 'আপনার তিলাওয়াত কেমন হলো?', howNote: 'আপনার পছন্দ পরের পুনরাবৃত্তি ঠিক করে', again: 'আবার দরকার', hard: 'কষ্টে', good: 'মুখস্থ', easy: 'সহজে', nextOn: 'পুনরাবৃত্তি {date}', fsrsNote: 'ব্যবধানে পুনরাবৃত্তি পদ্ধতিতে, ওপেন সোর্স লাইব্রেরি থেকে', plan: 'আমার পরিকল্পনা', planIntro: 'যা মুখস্থ করেছেন তা ভোলার আগে সময়মতো ফিরে আসে।', dueToday: 'আজ পুনরাবৃত্তি', upcoming: 'আসছে', planEmpty: 'পরিকল্পনায় এখনো কিছু নেই। একটি পৃষ্ঠা খুলুন, তারপর «হিফজ»।', planNote: 'আপনার পরিকল্পনা শুধু এই ডিভাইসে। পুনরাবৃত্তির সময় এখানে ও মুসহাফের ওপরে দেখা যায়, বিজ্ঞপ্তি ছাড়া।', pageItem: 'পৃষ্ঠা {n}, {sura}', dueLine: 'পৃষ্ঠা {n} পুনরাবৃত্তির সময়', review: 'পুনরাবৃত্তি', hideLine: 'এই লাইন লুকান', remove: 'পরিকল্পনা থেকে সরান', searchTitle: 'কুরআনে খুঁজুন', byWord: 'শব্দ', byRoot: 'মূল', searchHint: 'কুরআনের একটি শব্দ লিখুন (আরবি)', results: '{n}টি স্থান', noResults: 'এই শব্দের কোনো স্থান নেই।', rootMissing: 'মূল দিয়ে খোঁজা উৎস থেকে মূলের তথ্যের অপেক্ষায়; তা এখনো আসেনি।', textFrom: 'পাঠ বাদশাহ ফাহাদ কমপ্লেক্সের ফাইল থেকে, হাফস', offline: 'অফলাইন', download: 'ডাউনলোড ({size})', downloading: 'ডাউনলোড হচ্ছে… পৃষ্ঠা {n} / ৬০৪', onDevice: 'এই ডিভাইসে', deleteIt: 'মুছুন', deleteConfirm: '{name} এই ডিভাইস থেকে মুছবেন? অনলাইনে পড়তে পারবেন।', sizeNote: 'সংস্করণের ৬০৪ পৃষ্ঠার ফন্টের আকার, উৎসের সার্ভারে যেমন আছে। পৃষ্ঠার শব্দ অনলাইনে প্রতি ছয় দিনে নবায়ন হয়।', translit: 'আয়াতের নিচে লাতিন উচ্চারণ', translitSource: 'Quran Foundation থেকে, যেমন এসেছে। আরবি সবসময় উপরে।' },
  hi: { ...moreEn, levelWord: 'शब्द', levelLine: 'पंक्ति', levelAyah: 'आयत', hideBy: 'खोलें', showAll: 'सब दिखाएँ', done: 'पूरा', reciteHint: 'याद से सुनाएँ, शब्द छूकर खोलें', howWas: 'आपका सुनाना कैसा रहा?', howNote: 'आपका चुनाव अगली दोहराई तय करता है', again: 'दोबारा चाहिए', hard: 'मुश्किल से', good: 'याद है', easy: 'आसानी से', nextOn: 'दोहराई {date}', fsrsNote: 'समय अंतराल दोहराई की विधि से, ओपन सोर्स लाइब्रेरी से', plan: 'मेरी योजना', planIntro: 'जो आपने याद किया वह भूलने से पहले समय पर लौटता है।', dueToday: 'आज दोहराने को', upcoming: 'आगे', planEmpty: 'योजना में अभी कुछ नहीं। कोई पृष्ठ खोलें, फिर «हिफ़्ज़»।', planNote: 'आपकी योजना केवल इसी डिवाइस पर है। दोहराई का समय यहाँ और मुसहफ़ के ऊपर दिखता है, बिना सूचनाओं के।', pageItem: 'पृष्ठ {n}, {sura}', dueLine: 'पृष्ठ {n} दोहराने का समय', review: 'दोहराएँ', hideLine: 'यह पंक्ति छिपाएँ', remove: 'योजना से हटाएँ', searchTitle: 'क़ुरआन में खोजें', byWord: 'शब्द', byRoot: 'मूल', searchHint: 'क़ुरआन का कोई शब्द लिखें (अरबी)', results: '{n} स्थान', noResults: 'इस शब्द का कोई स्थान नहीं।', rootMissing: 'मूल से खोज स्रोत से मूल के डेटा की प्रतीक्षा में है; वह अभी नहीं आया।', textFrom: 'पाठ किंग फ़हद कॉम्प्लेक्स की फ़ाइल से, हफ़्स', offline: 'ऑफ़लाइन', download: 'डाउनलोड ({size})', downloading: 'डाउनलोड… पृष्ठ {n} / 604', onDevice: 'इस डिवाइस पर', deleteIt: 'हटाएँ', deleteConfirm: '{name} इस डिवाइस से हटाएँ? इंटरनेट से पढ़ सकेंगे।', sizeNote: 'संस्करण के 604 पृष्ठों के फ़ॉन्ट का आकार, जैसा स्रोत के सर्वर पर है। पृष्ठों के शब्द ऑनलाइन हर छह दिन में नए होते हैं।', translit: 'आयत के नीचे लैटिन उच्चारण', translitSource: 'Quran Foundation से, जैसा आया। अरबी हमेशा ऊपर।' },
}
export const MORE: Record<Lang, MoreStrings> = withPacks<MoreStrings>('web/src/quran/mushaf/strings.ts#MORE', MORE_BASE)
