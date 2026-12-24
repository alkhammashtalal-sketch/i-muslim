import type { Lang } from '../../../shared/api'
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'

// The qira'at sheets' strings (add-on 0072-add160 §ب2). Arabic and English written with the feature; the others
// machine-translated like the rest of the interface (Claude Opus 5.5), marked «ترجمة آلية» as the interface is. No
// Quranic text and no ruling here; the riwayat's and their readers' names stay Arabic with their transliteration (data,
// web/public/uthmani/index.json), never translated. No Latin letters inside the Arabic lines (§8): the site's name is
// spelled in Arabic there, as the recitation's credit does.
export type QiraatStrings = {
  /** The reader's button that opens the sheet. */
  open: string
  title: string
  intro: string
  tenNote: string
  readerOf: string
  about: string
  diff: string
  listen: string
  narrators: string
  ayatCount: string
  pages: string
  pagesNone: string
  fontLink: string
  licence: string
  diffIntro: string
  levelLetters: string
  levelLettersNote: string
  levelExact: string
  levelExactNote: string
  diffCount: string
  diffNone: string
  ayahOf: string
  absent: string
  more: string
  loading: string
  failed: string
  sizeNote: string
  listenNote: string
  playSura: string
  notInMoshaf: string
  hafs: string
  /** The riwayat mp3quran has as recitations and the Complex has no text for (decision 7, decisions-1.3). */
  audioTitle: string
  audioIntro: string
  /** «تلاوة بهذه الرواية، والنص المعروض حفص»: {name} is the riwaya whose text the reader shows (Hafs unless changed). */
  audioLabel: string
}

const ar: QiraatStrings = {
  open: 'القراءات',
  title: 'القراءات والروايات',
  intro: 'كل رواية بنص مجمع الملك فهد لطباعة المصحف الشريف وخطه لها، كما نشرهما.',
  tenNote: 'للقراءات العشر عشرون رواية، نشر المجمع منها نصًّا ثماني روايات لأربع قراءات، وهي كلها هنا.',
  readerOf: 'قراءة {name}',
  about: 'عن هذه القراءة',
  diff: 'الفروق عن حفص',
  listen: 'استمع بها',
  narrators: 'راوياه',
  ayatCount: 'عدد آياتها في هذه الرواية: {n}',
  pages: 'التعريف بالرواية وسندها من مصحف المجمع',
  pagesNone: 'لم ينشر المجمع على موقعه مصحفًا مطبوعًا بهذه الرواية، فلا صفحات تعريف لها هنا.',
  fontLink: 'خط الرواية وملفها على موقع المجمع',
  licence: 'رخصة خط المجمع في ملفه: الاستعمال والنسخ والتوزيع مجانًا، بلا بيع ولا تعديل. فالنص والخط هنا كما نشرهما المجمع.',
  diffIntro: 'مواضع اختلاف كلمات هذه الرواية عن رواية حفص في سورة {sura}، محسوبة آليًا كلمةً كلمةً من ملفي المجمع.',
  levelLetters: 'الحروف',
  levelLettersNote: 'تُقارَن الحروف والهمزات والحروف الصغيرة، لا الحركات ولا علامات الضبط.',
  levelExact: 'كل العلامات',
  levelExactNote: 'كل حرف وعلامة كما في الملفين، وفيها اختلاف طريقة الضبط بين ملفات المجمع.',
  diffCount: 'عدد المواضع: {n}',
  diffNone: 'لا فرق في هذه السورة على هذا المستوى.',
  ayahOf: '{name}، الآية {n}',
  absent: 'لا كلمة في موضعها',
  more: 'أظهر المزيد',
  loading: 'يُحمَّل…',
  failed: 'تعذّر تنزيل الملف الآن، ويُعاد حين يتصل الجهاز.',
  sizeNote: 'يُنزَّل الملف مرة ({mb} م.ب)، ثم يعمل بلا إنترنت.',
  listenNote: 'تلاوات بشرية بهذه الرواية كما وسمها موقع إم بي ثري قرآن، تُشغَّل من خوادمه بضغطتك، ولا نستضيفها.',
  playSura: 'استمع لسورة {sura}',
  notInMoshaf: 'هذه السورة ليست في هذا التسجيل.',
  hafs: 'حفص',
  audioTitle: 'روايات بالتلاوة وحدها',
  audioIntro: 'روايات لم ينشر المجمع نصها، ولها تلاوات بشرية في موقع إم بي ثري قرآن، تُشغَّل من خوادمه بضغطتك.',
  audioLabel: 'تلاوة بهذه الرواية، والنص المعروض {name}',
}

const en: QiraatStrings = {
  open: 'Readings',
  title: 'Readings and narrations',
  intro: 'Each narration in the King Fahd Quran Printing Complex’s own text and its font for it, as the Complex published them.',
  tenNote: 'The ten readings have twenty narrations; the Complex has published the text of eight of them, of four readings, and all eight are here.',
  readerOf: 'The reading of {name}',
  about: 'About this reading',
  diff: 'Differences from Hafs',
  listen: 'Listen in it',
  narrators: 'His two narrators',
  ayatCount: 'Its verses in this narration’s count: {n}',
  pages: 'The narration and its chain, from the Complex’s mushaf',
  pagesNone: 'The Complex has not published a printed mushaf in this narration on its site, so there are no introduction pages for it here.',
  fontLink: 'The narration’s font and file on the Complex’s site',
  licence: 'The licence in the Complex’s font file: use, copy and distribute free of cost, never sold or modified. So the text and the font here are as the Complex published them.',
  diffIntro: 'Where the words of this narration differ from Hafs’s in Surah {sura}, computed word by word from the Complex’s two files.',
  levelLetters: 'Letters',
  levelLettersNote: 'Compares the letters, the hamzas and the small letters, not the vowel marks or the other signs.',
  levelExact: 'Every mark',
  levelExactNote: 'Every letter and mark as in the two files, including how the Complex’s files differ in marking.',
  diffCount: 'Places: {n}',
  diffNone: 'No difference in this surah at this level.',
  ayahOf: '{name}, verse {n}',
  absent: 'No word in its place',
  more: 'Show more',
  loading: 'Loading…',
  failed: 'The file could not load now; it will try again when the device is online.',
  sizeNote: 'The file downloads once ({mb} MB), then works offline.',
  listenNote: 'Human recitations in this narration as mp3quran.net labels them, played from its servers when you press; we never host them.',
  playSura: 'Listen to Surah {sura}',
  notInMoshaf: 'This surah is not in this recording.',
  hafs: 'Hafs',
  audioTitle: 'Narrations in recitation only',
  audioIntro: 'Narrations whose text the Complex has not published, with human recitations on mp3quran.net, played from its servers when you press.',
  audioLabel: 'A recitation in this narration; the text shown is {name}',
}

const machine = (o: QiraatStrings): QiraatStrings => o

const QIRAAT_BASE: Record<BaseLang, QiraatStrings> = {
  ar,
  en,
  ur: machine({
    open: 'قراءات', title: 'قراءات اور روایات', intro: 'ہر روایت شاہ فہد قرآن پرنٹنگ کمپلیکس کے اپنے متن اور اسی روایت کے خط میں، جیسے مجمع نے شائع کیا۔',
    tenNote: 'دس قراءات کی بیس روایات ہیں؛ مجمع نے ان میں سے چار قراءات کی آٹھ روایات کا متن شائع کیا ہے، اور وہ سب یہاں ہیں۔',
    readerOf: '{name} کی قراءت', about: 'اس قراءت کے بارے میں', diff: 'حفص سے فرق', listen: 'اس میں سنیں', narrators: 'ان کے دو راوی',
    ayatCount: 'اس روایت کی گنتی میں آیات: {n}', pages: 'روایت اور اس کی سند، مجمع کے مصحف سے',
    pagesNone: 'مجمع نے اپنی ویب سائٹ پر اس روایت میں مطبوعہ مصحف شائع نہیں کیا، اس لیے یہاں اس کے تعارفی صفحات نہیں۔',
    fontLink: 'مجمع کی ویب سائٹ پر روایت کا خط اور فائل',
    licence: 'مجمع کی خط فائل میں لائسنس: مفت استعمال، نقل اور تقسیم، فروخت یا ترمیم کے بغیر۔ اس لیے یہاں متن اور خط ویسے ہی ہیں جیسے مجمع نے شائع کیے۔',
    diffIntro: 'سورۂ {sura} میں جہاں اس روایت کے الفاظ حفص سے مختلف ہیں، مجمع کی دونوں فائلوں سے لفظ بہ لفظ خودکار طور پر نکالے گئے۔',
    levelLetters: 'حروف', levelLettersNote: 'حروف، ہمزے اور چھوٹے حروف کا موازنہ، حرکات اور ضبط کی علامات کا نہیں۔', levelExact: 'تمام علامات',
    levelExactNote: 'دونوں فائلوں کا ہر حرف اور علامت، اور ان میں مجمع کی فائلوں کے ضبط کا فرق بھی۔', diffCount: 'مقامات: {n}', diffNone: 'اس سطح پر اس سورت میں کوئی فرق نہیں۔',
    ayahOf: '{name}، آیت {n}', absent: 'اس جگہ کوئی لفظ نہیں', more: 'مزید دکھائیں', loading: 'لوڈ ہو رہا ہے…', failed: 'فائل ابھی لوڈ نہیں ہو سکی؛ آلہ آن لائن ہونے پر دوبارہ کوشش ہوگی۔',
    sizeNote: 'فائل ایک بار ڈاؤن لوڈ ہوتی ہے ({mb} میگا بائٹس)، پھر انٹرنیٹ کے بغیر چلتی ہے۔',
    listenNote: 'اس روایت میں انسانی تلاوتیں جیسے mp3quran.net نے انہیں نشان زد کیا، آپ کے دبانے پر ان کے سرورز سے چلتی ہیں؛ ہم انہیں میزبانی نہیں کرتے۔',
    playSura: 'سورۂ {sura} سنیں', notInMoshaf: 'یہ سورت اس ریکارڈنگ میں نہیں۔', hafs: 'حفص',
    audioTitle: 'صرف تلاوت والی روایات', audioIntro: 'وہ روایات جن کا متن مجمع نے شائع نہیں کیا، اور mp3quran.net پر ان کی انسانی تلاوتیں ہیں، جو آپ کے دبانے پر ان کے سرورز سے چلتی ہیں۔',
    audioLabel: 'اس روایت میں تلاوت؛ دکھایا گیا متن {name} کا ہے',
  }),
  id: machine({
    open: 'Qiraat', title: 'Qiraat dan riwayat', intro: 'Setiap riwayat dengan teks Kompleks Percetakan Al-Qur’an Raja Fahd sendiri dan fonnya untuk riwayat itu, sebagaimana diterbitkan Kompleks.',
    tenNote: 'Qiraat sepuluh memiliki dua puluh riwayat; Kompleks telah menerbitkan teks delapan di antaranya, dari empat qiraat, dan kedelapannya ada di sini.',
    readerOf: 'Qiraat {name}', about: 'Tentang qiraat ini', diff: 'Perbedaan dengan Hafs', listen: 'Dengarkan dengan riwayat ini', narrators: 'Dua perawinya',
    ayatCount: 'Jumlah ayatnya dalam hitungan riwayat ini: {n}', pages: 'Pengenalan riwayat dan sanadnya, dari mushaf Kompleks',
    pagesNone: 'Kompleks belum menerbitkan mushaf cetak dalam riwayat ini di situsnya, jadi tidak ada halaman pengenalan untuknya di sini.',
    fontLink: 'Fon dan berkas riwayat di situs Kompleks',
    licence: 'Lisensi dalam berkas fon Kompleks: boleh digunakan, disalin, dan disebarkan secara gratis, tidak dijual dan tidak diubah. Maka teks dan fon di sini sebagaimana diterbitkan Kompleks.',
    diffIntro: 'Tempat kata-kata riwayat ini berbeda dari riwayat Hafs dalam Surah {sura}, dihitung otomatis kata demi kata dari dua berkas Kompleks.',
    levelLetters: 'Huruf', levelLettersNote: 'Membandingkan huruf, hamzah, dan huruf kecil, bukan harakat atau tanda dabt lainnya.', levelExact: 'Semua tanda',
    levelExactNote: 'Setiap huruf dan tanda seperti dalam kedua berkas, termasuk perbedaan cara pemberian tanda antar berkas Kompleks.', diffCount: 'Tempat: {n}', diffNone: 'Tidak ada perbedaan dalam surah ini pada tingkat ini.',
    ayahOf: '{name}, ayat {n}', absent: 'Tidak ada kata di tempatnya', more: 'Tampilkan lebih banyak', loading: 'Memuat…', failed: 'Berkas belum dapat dimuat; akan dicoba lagi saat perangkat terhubung.',
    sizeNote: 'Berkas diunduh sekali ({mb} MB), lalu berfungsi tanpa koneksi.',
    listenNote: 'Tilawah manusia dalam riwayat ini sebagaimana diberi label oleh mp3quran.net, diputar dari server mereka saat Anda menekan; kami tidak menyimpannya.',
    playSura: 'Dengarkan Surah {sura}', notInMoshaf: 'Surah ini tidak ada dalam rekaman ini.', hafs: 'Hafs',
    audioTitle: 'Riwayat dalam bacaan saja', audioIntro: 'Riwayat yang teksnya belum diterbitkan Kompleks, dengan bacaan manusia di mp3quran.net, diputar dari servernya saat Anda menekan.',
    audioLabel: 'Bacaan dengan riwayat ini; teks yang ditampilkan adalah {name}',
  }),
  ms: machine({
    open: 'Qiraat', title: 'Qiraat dan riwayat', intro: 'Setiap riwayat dengan teks Kompleks Percetakan Al-Quran Raja Fahd sendiri dan fonnya untuk riwayat itu, seperti yang diterbitkan Kompleks.',
    tenNote: 'Qiraat sepuluh mempunyai dua puluh riwayat; Kompleks telah menerbitkan teks lapan daripadanya, daripada empat qiraat, dan kesemuanya ada di sini.',
    readerOf: 'Qiraat {name}', about: 'Tentang qiraat ini', diff: 'Perbezaan dengan Hafs', listen: 'Dengar dengan riwayat ini', narrators: 'Dua perawinya',
    ayatCount: 'Bilangan ayatnya dalam kiraan riwayat ini: {n}', pages: 'Pengenalan riwayat dan sanadnya, daripada mushaf Kompleks',
    pagesNone: 'Kompleks belum menerbitkan mushaf bercetak dalam riwayat ini di laman webnya, maka tiada halaman pengenalan untuknya di sini.',
    fontLink: 'Fon dan fail riwayat di laman web Kompleks',
    licence: 'Lesen dalam fail fon Kompleks: boleh digunakan, disalin dan diedarkan secara percuma, tidak dijual dan tidak diubah. Maka teks dan fon di sini seperti yang diterbitkan Kompleks.',
    diffIntro: 'Tempat perkataan riwayat ini berbeza daripada riwayat Hafs dalam Surah {sura}, dikira secara automatik perkataan demi perkataan daripada dua fail Kompleks.',
    levelLetters: 'Huruf', levelLettersNote: 'Membandingkan huruf, hamzah dan huruf kecil, bukan baris atau tanda dabt yang lain.', levelExact: 'Semua tanda',
    levelExactNote: 'Setiap huruf dan tanda seperti dalam kedua-dua fail, termasuk perbezaan cara penandaan antara fail Kompleks.', diffCount: 'Tempat: {n}', diffNone: 'Tiada perbezaan dalam surah ini pada tahap ini.',
    ayahOf: '{name}, ayat {n}', absent: 'Tiada perkataan di tempatnya', more: 'Tunjukkan lagi', loading: 'Memuatkan…', failed: 'Fail tidak dapat dimuatkan sekarang; akan dicuba lagi apabila peranti bersambung.',
    sizeNote: 'Fail dimuat turun sekali ({mb} MB), kemudian berfungsi tanpa sambungan.',
    listenNote: 'Bacaan manusia dalam riwayat ini seperti yang dilabel oleh mp3quran.net, dimainkan daripada pelayan mereka apabila anda menekan; kami tidak menyimpannya.',
    playSura: 'Dengar Surah {sura}', notInMoshaf: 'Surah ini tiada dalam rakaman ini.', hafs: 'Hafs',
    audioTitle: 'Riwayat dalam bacaan sahaja', audioIntro: 'Riwayat yang teksnya belum diterbitkan oleh Kompleks, dengan bacaan manusia di mp3quran.net, dimainkan dari pelayannya apabila anda menekan.',
    audioLabel: 'Bacaan dengan riwayat ini; teks yang dipaparkan ialah {name}',
  }),
  tr: machine({
    open: 'Kıraatler', title: 'Kıraatler ve rivayetler', intro: 'Her rivayet, Kral Fahd Mushaf Basım Kompleksi’nin kendi metni ve o rivayet için hazırladığı hattıyla, Kompleks’in yayımladığı gibi.',
    tenNote: 'On kıraatin yirmi rivayeti vardır; Kompleks bunlardan dört kıraate ait sekiz rivayetin metnini yayımlamıştır ve sekizi de burada.',
    readerOf: '{name} kıraati', about: 'Bu kıraat hakkında', diff: 'Hafs’tan farklar', listen: 'Bu rivayetle dinle', narrators: 'İki râvisi',
    ayatCount: 'Bu rivayetin sayımında ayet sayısı: {n}', pages: 'Rivayet ve senedi, Kompleks’in mushafından',
    pagesNone: 'Kompleks bu rivayette basılı bir mushafı sitesinde yayımlamamıştır; bu yüzden burada tanıtım sayfası yok.',
    fontLink: 'Rivayetin hattı ve dosyası Kompleks’in sitesinde',
    licence: 'Kompleks’in hat dosyasındaki lisans: ücretsiz kullanma, kopyalama ve dağıtma; satılamaz ve değiştirilemez. Bu yüzden buradaki metin ve hat Kompleks’in yayımladığı gibidir.',
    diffIntro: '{sura} suresinde bu rivayetin kelimelerinin Hafs rivayetinden ayrıldığı yerler, Kompleks’in iki dosyasından kelime kelime otomatik hesaplanmıştır.',
    levelLetters: 'Harfler', levelLettersNote: 'Harfler, hemzeler ve küçük harfler karşılaştırılır; harekeler ve diğer zabt işaretleri değil.', levelExact: 'Bütün işaretler',
    levelExactNote: 'İki dosyadaki her harf ve işaret; Kompleks dosyalarının işaretleme farkları da dahil.', diffCount: 'Yerler: {n}', diffNone: 'Bu seviyede bu surede fark yok.',
    ayahOf: '{name}, {n}. ayet', absent: 'Yerinde kelime yok', more: 'Daha fazla göster', loading: 'Yükleniyor…', failed: 'Dosya şu anda yüklenemedi; cihaz bağlandığında yeniden denenecek.',
    sizeNote: 'Dosya bir kez indirilir ({mb} MB), sonra bağlantısız çalışır.',
    listenNote: 'Bu rivayetteki insan tilavetleri, mp3quran.net’in etiketlediği gibi; bastığınızda onların sunucularından çalınır, biz barındırmayız.',
    playSura: '{sura} suresini dinle', notInMoshaf: 'Bu sure bu kayıtta yok.', hafs: 'Hafs',
    audioTitle: 'Yalnızca tilavetle rivayetler', audioIntro: 'Metnini Kompleks’in yayımlamadığı, mp3quran.net’te insan tilavetleri bulunan rivayetler; bastığınızda onun sunucularından çalınır.',
    audioLabel: 'Bu rivayetle tilavet; gösterilen metin {name} rivayetidir',
  }),
  fr: machine({
    open: 'Lectures', title: 'Lectures et transmissions', intro: 'Chaque transmission dans le texte même du Complexe Roi Fahd pour l’impression du Noble Coran et dans sa police pour elle, tels que le Complexe les a publiés.',
    tenNote: 'Les dix lectures comptent vingt transmissions ; le Complexe a publié le texte de huit d’entre elles, de quatre lectures, et les huit sont ici.',
    readerOf: 'La lecture de {name}', about: 'À propos de cette lecture', diff: 'Différences avec Hafs', listen: 'Écouter dans cette transmission', narrators: 'Ses deux transmetteurs',
    ayatCount: 'Ses versets selon le décompte de cette transmission : {n}', pages: 'La transmission et sa chaîne, d’après le mushaf du Complexe',
    pagesNone: 'Le Complexe n’a pas publié sur son site de mushaf imprimé dans cette transmission ; il n’y a donc pas de pages de présentation ici.',
    fontLink: 'La police et le fichier de la transmission sur le site du Complexe',
    licence: 'La licence du fichier de police du Complexe : utilisation, copie et diffusion gratuites, sans vente ni modification. Le texte et la police sont donc ici tels que le Complexe les a publiés.',
    diffIntro: 'Les endroits où les mots de cette transmission diffèrent de ceux de Hafs dans la sourate {sura}, calculés automatiquement mot à mot à partir des deux fichiers du Complexe.',
    levelLetters: 'Lettres', levelLettersNote: 'Compare les lettres, les hamzas et les petites lettres, pas les voyelles ni les autres signes.', levelExact: 'Tous les signes',
    levelExactNote: 'Chaque lettre et chaque signe tels que dans les deux fichiers, y compris les différences de notation entre les fichiers du Complexe.', diffCount: 'Endroits : {n}', diffNone: 'Aucune différence dans cette sourate à ce niveau.',
    ayahOf: '{name}, verset {n}', absent: 'Aucun mot à sa place', more: 'Afficher plus', loading: 'Chargement…', failed: 'Le fichier n’a pas pu se charger ; nouvel essai dès que l’appareil sera connecté.',
    sizeNote: 'Le fichier se télécharge une fois ({mb} Mo), puis fonctionne hors ligne.',
    listenNote: 'Des récitations humaines dans cette transmission, telles que mp3quran.net les étiquette, lues depuis ses serveurs quand vous appuyez ; nous ne les hébergeons pas.',
    playSura: 'Écouter la sourate {sura}', notInMoshaf: 'Cette sourate n’est pas dans cet enregistrement.', hafs: 'Hafs',
    audioTitle: 'Transmissions en récitation seulement', audioIntro: 'Des transmissions dont le Complexe n’a pas publié le texte, avec des récitations humaines sur mp3quran.net, lues depuis ses serveurs quand vous appuyez.',
    audioLabel: 'Récitation dans cette transmission ; le texte affiché est celui de {name}',
  }),
  es: machine({
    open: 'Lecturas', title: 'Lecturas y transmisiones', intro: 'Cada transmisión con el texto propio del Complejo Rey Fahd para la Impresión del Noble Corán y su fuente para ella, tal como el Complejo los publicó.',
    tenNote: 'Las diez lecturas tienen veinte transmisiones; el Complejo ha publicado el texto de ocho de ellas, de cuatro lecturas, y las ocho están aquí.',
    readerOf: 'La lectura de {name}', about: 'Sobre esta lectura', diff: 'Diferencias con Hafs', listen: 'Escuchar en esta transmisión', narrators: 'Sus dos transmisores',
    ayatCount: 'Sus aleyas según el cómputo de esta transmisión: {n}', pages: 'La transmisión y su cadena, del mushaf del Complejo',
    pagesNone: 'El Complejo no ha publicado en su sitio un mushaf impreso en esta transmisión, así que aquí no hay páginas de presentación.',
    fontLink: 'La fuente y el archivo de la transmisión en el sitio del Complejo',
    licence: 'La licencia del archivo de fuente del Complejo: uso, copia y distribución gratuitos, sin venta ni modificación. Por eso el texto y la fuente están aquí tal como el Complejo los publicó.',
    diffIntro: 'Dónde las palabras de esta transmisión difieren de las de Hafs en la sura {sura}, calculado automáticamente palabra por palabra a partir de los dos archivos del Complejo.',
    levelLetters: 'Letras', levelLettersNote: 'Compara las letras, las hamzas y las letras pequeñas, no las vocales ni los demás signos.', levelExact: 'Todos los signos',
    levelExactNote: 'Cada letra y signo como en los dos archivos, incluidas las diferencias de notación entre los archivos del Complejo.', diffCount: 'Lugares: {n}', diffNone: 'No hay diferencias en esta sura en este nivel.',
    ayahOf: '{name}, aleya {n}', absent: 'Ninguna palabra en su lugar', more: 'Mostrar más', loading: 'Cargando…', failed: 'El archivo no pudo cargarse ahora; se volverá a intentar cuando el dispositivo tenga conexión.',
    sizeNote: 'El archivo se descarga una vez ({mb} MB) y luego funciona sin conexión.',
    listenNote: 'Recitaciones humanas en esta transmisión tal como mp3quran.net las etiqueta, reproducidas desde sus servidores cuando pulsas; nunca las alojamos.',
    playSura: 'Escuchar la sura {sura}', notInMoshaf: 'Esta sura no está en esta grabación.', hafs: 'Hafs',
    audioTitle: 'Transmisiones solo en recitación', audioIntro: 'Transmisiones cuyo texto el Complejo no ha publicado, con recitaciones humanas en mp3quran.net, reproducidas desde sus servidores al pulsar.',
    audioLabel: 'Recitación en esta transmisión; el texto mostrado es el de {name}',
  }),
  bn: machine({
    open: 'কিরাআত', title: 'কিরাআত ও রিওয়ায়াত', intro: 'প্রতিটি রিওয়ায়াত বাদশাহ ফাহাদ কুরআন মুদ্রণ কমপ্লেক্সের নিজস্ব পাঠ ও সেই রিওয়ায়াতের জন্য তার ফন্টে, যেমন কমপ্লেক্স প্রকাশ করেছে।',
    tenNote: 'দশ কিরাআতের বিশটি রিওয়ায়াত; কমপ্লেক্স এর মধ্যে চার কিরাআতের আটটি রিওয়ায়াতের পাঠ প্রকাশ করেছে, আর আটটিই এখানে আছে।',
    readerOf: '{name}-এর কিরাআত', about: 'এই কিরাআত সম্পর্কে', diff: 'হাফস থেকে পার্থক্য', listen: 'এই রিওয়ায়াতে শুনুন', narrators: 'তাঁর দুই রাবী',
    ayatCount: 'এই রিওয়ায়াতের গণনায় আয়াত: {n}', pages: 'রিওয়ায়াত ও তার সনদ, কমপ্লেক্সের মুসহাফ থেকে',
    pagesNone: 'কমপ্লেক্স তার ওয়েবসাইটে এই রিওয়ায়াতে কোনো মুদ্রিত মুসহাফ প্রকাশ করেনি, তাই এখানে এর পরিচিতি পৃষ্ঠা নেই।',
    fontLink: 'কমপ্লেক্সের ওয়েবসাইটে রিওয়ায়াতের ফন্ট ও ফাইল',
    licence: 'কমপ্লেক্সের ফন্ট ফাইলের লাইসেন্স: বিনামূল্যে ব্যবহার, অনুলিপি ও বিতরণ, বিক্রি বা পরিবর্তন নয়। তাই এখানে পাঠ ও ফন্ট কমপ্লেক্স যেমন প্রকাশ করেছে তেমনই।',
    diffIntro: 'সূরা {sura}-তে এই রিওয়ায়াতের শব্দ যেখানে হাফসের থেকে ভিন্ন, কমপ্লেক্সের দুই ফাইল থেকে শব্দে শব্দে স্বয়ংক্রিয়ভাবে নির্ণীত।',
    levelLetters: 'হরফ', levelLettersNote: 'হরফ, হামযা ও ছোট হরফের তুলনা, হরকত বা অন্যান্য যবত চিহ্নের নয়।', levelExact: 'সব চিহ্ন',
    levelExactNote: 'দুই ফাইলের প্রতিটি হরফ ও চিহ্ন, কমপ্লেক্সের ফাইলগুলোর চিহ্ন দেওয়ার পার্থক্যসহ।', diffCount: 'স্থান: {n}', diffNone: 'এই স্তরে এই সূরায় কোনো পার্থক্য নেই।',
    ayahOf: '{name}, আয়াত {n}', absent: 'এর স্থানে কোনো শব্দ নেই', more: 'আরও দেখান', loading: 'লোড হচ্ছে…', failed: 'ফাইলটি এখন লোড হয়নি; ডিভাইস অনলাইনে এলে আবার চেষ্টা করা হবে।',
    sizeNote: 'ফাইলটি একবার ডাউনলোড হয় ({mb} MB), তারপর অফলাইনে চলে।',
    listenNote: 'এই রিওয়ায়াতে মানুষের তিলাওয়াত, mp3quran.net যেমন চিহ্নিত করেছে; আপনি চাপলে তাদের সার্ভার থেকে বাজে, আমরা সংরক্ষণ করি না।',
    playSura: 'সূরা {sura} শুনুন', notInMoshaf: 'এই সূরা এই রেকর্ডিংয়ে নেই।', hafs: 'হাফস',
    audioTitle: 'শুধু তিলাওয়াতে রিওয়ায়াত', audioIntro: 'যেসব রিওয়ায়াতের পাঠ কমপ্লেক্স প্রকাশ করেনি, mp3quran.net-এ সেগুলোর মানুষের তিলাওয়াত আছে, আপনি চাপলে তাদের সার্ভার থেকে বাজে।',
    audioLabel: 'এই রিওয়ায়াতে তিলাওয়াত; দেখানো পাঠ {name}-এর',
  }),
  hi: machine({
    open: 'क़िराअतें', title: 'क़िराअतें और रिवायतें', intro: 'हर रिवायत किंग फ़हद क़ुरआन प्रिंटिंग कॉम्प्लेक्स के अपने पाठ और उस रिवायत के लिए उसके फ़ॉन्ट में, जैसा कॉम्प्लेक्स ने प्रकाशित किया।',
    tenNote: 'दस क़िराअतों की बीस रिवायतें हैं; कॉम्प्लेक्स ने इनमें से चार क़िराअतों की आठ रिवायतों का पाठ प्रकाशित किया है, और आठों यहाँ हैं।',
    readerOf: '{name} की क़िराअत', about: 'इस क़िराअत के बारे में', diff: 'हफ़्स से अंतर', listen: 'इस रिवायत में सुनें', narrators: 'उनके दो रावी',
    ayatCount: 'इस रिवायत की गिनती में आयतें: {n}', pages: 'रिवायत और उसकी सनद, कॉम्प्लेक्स के मुसहफ़ से',
    pagesNone: 'कॉम्प्लेक्स ने अपनी वेबसाइट पर इस रिवायत में छपा मुसहफ़ प्रकाशित नहीं किया, इसलिए यहाँ इसके परिचय पृष्ठ नहीं हैं।',
    fontLink: 'कॉम्प्लेक्स की वेबसाइट पर रिवायत का फ़ॉन्ट और फ़ाइल',
    licence: 'कॉम्प्लेक्स की फ़ॉन्ट फ़ाइल का लाइसेंस: मुफ़्त उपयोग, प्रतिलिपि और वितरण, बिक्री या बदलाव नहीं। इसलिए यहाँ पाठ और फ़ॉन्ट वैसे ही हैं जैसे कॉम्प्लेक्स ने प्रकाशित किए।',
    diffIntro: 'सूरह {sura} में जहाँ इस रिवायत के शब्द हफ़्स से अलग हैं, कॉम्प्लेक्स की दोनों फ़ाइलों से शब्द-दर-शब्द स्वचालित रूप से निकाले गए।',
    levelLetters: 'अक्षर', levelLettersNote: 'अक्षरों, हमज़ा और छोटे अक्षरों की तुलना, हरकतों या अन्य ज़ब्त चिह्नों की नहीं।', levelExact: 'सभी चिह्न',
    levelExactNote: 'दोनों फ़ाइलों का हर अक्षर और चिह्न, कॉम्प्लेक्स की फ़ाइलों में चिह्न लगाने के अंतर सहित।', diffCount: 'स्थान: {n}', diffNone: 'इस स्तर पर इस सूरह में कोई अंतर नहीं।',
    ayahOf: '{name}, आयत {n}', absent: 'इसकी जगह कोई शब्द नहीं', more: 'और दिखाएँ', loading: 'लोड हो रहा है…', failed: 'फ़ाइल अभी लोड नहीं हुई; डिवाइस ऑनलाइन होने पर फिर कोशिश होगी।',
    sizeNote: 'फ़ाइल एक बार डाउनलोड होती है ({mb} MB), फिर बिना इंटरनेट चलती है।',
    listenNote: 'इस रिवायत में मानवीय तिलावतें, जैसा mp3quran.net ने चिह्नित किया; आपके दबाने पर उनके सर्वर से चलती हैं, हम इन्हें होस्ट नहीं करते।',
    playSura: 'सूरह {sura} सुनें', notInMoshaf: 'यह सूरह इस रिकॉर्डिंग में नहीं है।', hafs: 'हफ़्स',
    audioTitle: 'केवल तिलावत वाली रिवायतें', audioIntro: 'वे रिवायतें जिनका पाठ कॉम्प्लेक्स ने प्रकाशित नहीं किया, mp3quran.net पर उनकी मानवीय तिलावतें हैं, जो आपके दबाने पर उनके सर्वर से चलती हैं।',
    audioLabel: 'इस रिवायत में तिलावत; दिखाया गया पाठ {name} का है',
  }),
}

export const QIRAAT: Record<Lang, QiraatStrings> = withPacks<QiraatStrings>('web/src/quran/qiraat-strings.ts#QIRAAT', QIRAAT_BASE)
