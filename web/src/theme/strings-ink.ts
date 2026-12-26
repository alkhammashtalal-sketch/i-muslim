// «نمط التصميم» and «المظهر» in the settings (QUEUE 15 Dec 03:45 §2; relay/w1/topics/settings-premium.md, its addendum
// of 15 Dec 07:05; relay/w1/topics/design-system-ink.md §5), and the font's line on «المصادر والشكر», behind
// VITE_THEME_INK: labels only, no ayah or hadith. Arabic as the boards write them (settings/ink/models_sti.py), English
// written for them, short and calm (CLAUDE.md §11); the other eight here and the 22 later languages in their packs
// (web/src/i18n/packs/<code>.json), machine-translated like the rest of the interface, in the same work (CLAUDE.md §4).
// The table leaves the packs of a build without the flag (web/flag-packs.ts), and only StyleSettings.tsx and
// InkCredit.tsx, each loaded lazily under the flag, read it. The preview cards' words are the times page's own (TODAY).
import type { Lang } from '../../../shared/api'
import { withPacks } from '../i18n/pack-core'

const en = {
  /** the section's title, with the badge beside it */
  styleTitle: 'Design style',
  newBadge: 'New',
  /** the two cards: the name, and the line under it */
  ornate: 'Ornate',
  ornateSub: 'Gold frames and paintings',
  ink: 'Ink',
  inkSub: 'Calm, with the lettering at its heart',
  /** «المظهر» and its four choices (the first the default) */
  appearanceTitle: 'Appearance',
  auto: 'Automatic with Fajr and Maghrib',
  autoSub: 'Day from Fajr, night from Maghrib',
  system: 'As set on the phone',
  day: 'Always day',
  night: 'Always night',
  note: 'It does not change while you read; it changes when you open the app or move between screens.',
  /** on «المصادر والشكر», before the du'a */
  credit: 'The Ink style sets its headings and reading text in Markazi Text, under the SIL Open Font License.',
  licence: 'Licence text',
  /** the search in «الإعدادات» (B21): the other words that find each row, comma-separated */
  searchStyle: 'style, theme, design, look',
  searchAppearance: 'appearance, dark, light, night, day, dark mode',
  /** under the reading mode's «تمّ» ({done} the button's own word; the council of 24 Dec 2026, item 3) */
  tapDone: 'Tap “{done}” once you have said it.',
  /** the tasbih's count begun again, beside «تراجع» for five seconds (the council of 25 Dec 2026, item 17) */
  countReset: 'The count is back at zero',
}
export type InkStrings = typeof en

const ar: InkStrings = {
  styleTitle: 'نمط التصميم',
  newBadge: 'جديد',
  ornate: 'مزخرف',
  ornateSub: 'إطارات ذهبية ولوحات',
  ink: 'حبر',
  inkSub: 'هادئ، والخط أساسه',
  appearanceTitle: 'المظهر',
  auto: 'تلقائي مع الفجر والمغرب',
  autoSub: 'نهاري من الفجر، وليلي من المغرب',
  system: 'حسب إعداد الجوال',
  day: 'نهاري دائمًا',
  night: 'ليلي دائمًا',
  note: 'لا يتبدّل وأنت تقرأ؛ يتبدّل حين تفتح التطبيق أو تنتقل بين الشاشات.',
  credit: 'عناوين نمط «حبر» ونص القراءة فيه بخط «مركزي»، برخصة الخطوط المفتوحة.',
  licence: 'نص الرخصة',
  searchStyle: 'النمط، الثيم، التصميم، الشكل',
  searchAppearance: 'المظهر، ليلي، نهاري، داكن، فاتح، الوضع الليلي',
  tapDone: 'اضغط {done} بعد أن تقوله.',
  countReset: 'صُفّر العدّ',
}

const ur: InkStrings = {
  styleTitle: 'ڈیزائن کا انداز',
  newBadge: 'نیا',
  ornate: 'مزین',
  ornateSub: 'سنہری فریم اور نقش',
  ink: 'سیاہی',
  inkSub: 'پُرسکون، اور تحریر ہی مرکز',
  appearanceTitle: 'ظاہری شکل',
  auto: 'فجر اور مغرب کے ساتھ خودکار',
  autoSub: 'فجر سے دن، اور مغرب سے رات',
  system: 'فون کی ترتیب کے مطابق',
  day: 'ہمیشہ دن',
  night: 'ہمیشہ رات',
  note: 'پڑھتے ہوئے نہیں بدلتا؛ ایپ کھولنے یا اسکرینوں کے درمیان جانے پر بدلتا ہے۔',
  credit: '«سیاہی» انداز کی سرخیاں اور مطالعے کا متن «مرکزی» فونٹ میں ہیں، اوپن فونٹ لائسنس کے تحت۔',
  licence: 'لائسنس کا متن',
  searchStyle: 'انداز، تھیم، ڈیزائن، شکل',
  searchAppearance: 'ظاہری شکل، رات، دن، گہرا، ہلکا',
  tapDone: 'پڑھ لینے کے بعد «{done}» دبائیں۔',
  countReset: 'گنتی صفر ہو گئی',
}

const id: InkStrings = {
  styleTitle: 'Gaya desain',
  newBadge: 'Baru',
  ornate: 'Berhias',
  ornateSub: 'Bingkai emas dan lukisan',
  ink: 'Tinta',
  inkSub: 'Tenang, tulisan menjadi pusatnya',
  appearanceTitle: 'Tampilan',
  auto: 'Otomatis mengikuti Subuh dan Magrib',
  autoSub: 'Siang sejak Subuh, malam sejak Magrib',
  system: 'Mengikuti pengaturan ponsel',
  day: 'Selalu siang',
  night: 'Selalu malam',
  note: 'Tidak berubah saat Anda membaca; berubah saat Anda membuka aplikasi atau berpindah layar.',
  credit: 'Gaya Tinta memakai Markazi Text untuk judul dan teks bacaan, dengan SIL Open Font License.',
  licence: 'Teks lisensi',
  searchStyle: 'gaya, tema, desain, tampilan',
  searchAppearance: 'tampilan, gelap, terang, malam, siang, mode gelap',
  tapDone: 'Tekan “{done}” setelah Anda mengucapkannya.',
  countReset: 'Hitungan diatur ulang',
}

const ms: InkStrings = {
  styleTitle: 'Gaya reka bentuk',
  newBadge: 'Baharu',
  ornate: 'Berhias',
  ornateSub: 'Bingkai emas dan lukisan',
  ink: 'Dakwat',
  inkSub: 'Tenang, tulisan menjadi tumpuan',
  appearanceTitle: 'Paparan',
  auto: 'Automatik mengikut Subuh dan Maghrib',
  autoSub: 'Siang dari Subuh, malam dari Maghrib',
  system: 'Mengikut tetapan telefon',
  day: 'Sentiasa siang',
  night: 'Sentiasa malam',
  note: 'Tidak berubah semasa anda membaca; berubah apabila anda membuka aplikasi atau beralih skrin.',
  credit: 'Gaya Dakwat menggunakan Markazi Text untuk tajuk dan teks bacaan, di bawah SIL Open Font License.',
  licence: 'Teks lesen',
  searchStyle: 'gaya, tema, reka bentuk, rupa',
  searchAppearance: 'penampilan, gelap, cerah, malam, siang, mod gelap',
  tapDone: 'Tekan “{done}” selepas anda membacanya.',
  countReset: 'Kiraan diset semula',
}

const tr: InkStrings = {
  styleTitle: 'Tasarım stili',
  newBadge: 'Yeni',
  ornate: 'Süslemeli',
  ornateSub: 'Altın çerçeveler ve tablolar',
  ink: 'Mürekkep',
  inkSub: 'Sakin, yazı ön planda',
  appearanceTitle: 'Görünüm',
  auto: 'İmsak ve Akşam ile otomatik',
  autoSub: 'İmsaktan itibaren gündüz, akşamdan itibaren gece',
  system: 'Telefonun ayarına göre',
  day: 'Her zaman gündüz',
  night: 'Her zaman gece',
  note: 'Okurken değişmez; uygulamayı açtığınızda veya ekranlar arasında geçtiğinizde değişir.',
  credit: 'Mürekkep stilinin başlıkları ve okuma metni Markazi Text yazı tipiyle, SIL Open Font License altında.',
  licence: 'Lisans metni',
  searchStyle: 'stil, tema, tasarım, görünüm',
  searchAppearance: 'görünüm, koyu, açık, gece, gündüz, karanlık mod',
  tapDone: 'Söyledikten sonra “{done}” düğmesine dokunun.',
  countReset: 'Sayım sıfırlandı',
}

const fr: InkStrings = {
  styleTitle: 'Style de design',
  newBadge: 'Nouveau',
  ornate: 'Orné',
  ornateSub: 'Cadres dorés et peintures',
  ink: 'Encre',
  inkSub: 'Calme, l’écriture au premier plan',
  appearanceTitle: 'Apparence',
  auto: 'Automatique avec Fajr et Maghrib',
  autoSub: 'Jour dès Fajr, nuit dès Maghrib',
  system: 'Selon le réglage du téléphone',
  day: 'Toujours jour',
  night: 'Toujours nuit',
  note: 'Il ne change pas pendant votre lecture ; il change quand vous ouvrez l’application ou passez d’un écran à l’autre.',
  credit: 'Le style Encre compose ses titres et son texte de lecture en Markazi Text, sous SIL Open Font License.',
  licence: 'Texte de la licence',
  searchStyle: 'style, thème, design, apparence',
  searchAppearance: 'apparence, sombre, clair, nuit, jour, mode sombre',
  tapDone: 'Touchez « {done} » une fois que vous l’avez dit.',
  countReset: 'Compteur remis à zéro',
}

const es: InkStrings = {
  styleTitle: 'Estilo de diseño',
  newBadge: 'Nuevo',
  ornate: 'Ornamentado',
  ornateSub: 'Marcos dorados y pinturas',
  ink: 'Tinta',
  inkSub: 'Sereno, con la escritura como protagonista',
  appearanceTitle: 'Apariencia',
  auto: 'Automático con Fayr y Magrib',
  autoSub: 'Día desde Fayr, noche desde Magrib',
  system: 'Según el ajuste del teléfono',
  day: 'Siempre de día',
  night: 'Siempre de noche',
  note: 'No cambia mientras lees; cambia al abrir la aplicación o al pasar de una pantalla a otra.',
  credit: 'El estilo Tinta usa Markazi Text en sus títulos y en su texto de lectura, con SIL Open Font License.',
  licence: 'Texto de la licencia',
  searchStyle: 'estilo, tema, diseño, aspecto',
  searchAppearance: 'apariencia, oscuro, claro, noche, día, modo oscuro',
  tapDone: 'Toca «{done}» cuando lo hayas dicho.',
  countReset: 'Cuenta puesta a cero',
}

const bn: InkStrings = {
  styleTitle: 'ডিজাইনের ধরন',
  newBadge: 'নতুন',
  ornate: 'অলংকৃত',
  ornateSub: 'সোনালি ফ্রেম ও চিত্র',
  ink: 'কালি',
  inkSub: 'শান্ত, লেখাই মূল',
  appearanceTitle: 'চেহারা',
  auto: 'ফজর ও মাগরিবের সাথে স্বয়ংক্রিয়',
  autoSub: 'ফজর থেকে দিন, মাগরিব থেকে রাত',
  system: 'ফোনের সেটিং অনুযায়ী',
  day: 'সবসময় দিন',
  night: 'সবসময় রাত',
  note: 'পড়ার সময় বদলায় না; অ্যাপ খুললে বা এক স্ক্রিন থেকে অন্যটিতে গেলে বদলায়।',
  credit: '«কালি» ধরনের শিরোনাম ও পাঠের লেখা Markazi Text ফন্টে, SIL Open Font License-এর অধীনে।',
  licence: 'লাইসেন্সের লেখা',
  searchStyle: 'স্টাইল, থিম, নকশা, ধরন',
  searchAppearance: 'চেহারা, অন্ধকার, হালকা, রাত, দিন',
  tapDone: 'বলা হলে “{done}” চাপুন।',
  countReset: 'গণনা শূন্য করা হয়েছে',
}

const hi: InkStrings = {
  styleTitle: 'डिज़ाइन की शैली',
  newBadge: 'नया',
  ornate: 'अलंकृत',
  ornateSub: 'सुनहरे फ़्रेम और चित्र',
  ink: 'स्याही',
  inkSub: 'शांत, लिखावट ही मुख्य',
  appearanceTitle: 'रूप',
  auto: 'फ़ज्र और मग़रिब के साथ स्वचालित',
  autoSub: 'फ़ज्र से दिन, मग़रिब से रात',
  system: 'फ़ोन की सेटिंग के अनुसार',
  day: 'हमेशा दिन',
  night: 'हमेशा रात',
  note: 'पढ़ते समय नहीं बदलता; ऐप खोलने या स्क्रीन बदलने पर बदलता है।',
  credit: '«स्याही» शैली के शीर्षक और पढ़ने का पाठ Markazi Text फ़ॉन्ट में, SIL Open Font License के तहत।',
  licence: 'लाइसेंस का पाठ',
  searchStyle: 'शैली, थीम, डिज़ाइन, रूप',
  searchAppearance: 'रूप-रंग, गहरा, हल्का, रात, दिन, डार्क मोड',
  tapDone: 'पढ़ लेने के बाद “{done}” दबाएँ।',
  countReset: 'गिनती शून्य की गई',
}

export const INK_TEXT: Record<Lang, InkStrings> = withPacks<InkStrings>('web/src/theme/strings-ink.ts#INK_TEXT', { ar, en, ur, id, ms, tr, fr, es, bn, hi })
