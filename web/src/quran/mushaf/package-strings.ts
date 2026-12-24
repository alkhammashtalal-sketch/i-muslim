import type { Lang } from '../../../../shared/api'
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'

// The «المصاحف» sheet's packages (Talal, 5 Nov 2026, «القارئ ١ الحجم»), «نص المصحف بلا صفحات» in the 1422 glyphs,
// and the «المعلّم» note. «errNetwork» names no cause: a refused answer (CORS) and a dropped connection look the same to
// the page (add150's device check: «انقطع الاتصال» was shown for a refusal). Arabic and English written for this
// decision; the eight others machine-translated like the rest of the interface. No Quranic text, no ruling, no person's name, and no Latin letters inside the Arabic.

export type PkgStrings = {
  size: string
  preview: string
  previewHide: string
  previewNote: string
  previewOffline: string
  download: string
  progress: string
  progressLabel: string
  cancel: string
  resume: string
  partial: string
  retry: string
  errIntegrity: string
  errNetwork: string
  errOffline: string
  errQuota: string
  errStorage: string
  errManifest: string
  errUnavailable: string
  ready: string
  readyOnline: string
  syncing: string
  wordsFailed: string
  deleteIt: string
  deleteConfirm: string
  keep: string
  sizeNote: string
  qcfText: string
  qcfTextNote: string
  muallimNote: string
  muallimLabel: string
}

const ar: PkgStrings = {
  size: 'الحجم {size}',
  preview: 'معاينة',
  previewHide: 'أخفِ المعاينة',
  previewNote: 'صفحة من هذه الطبعة من الإنترنت، ولا يُحفظ منها شيء على جهازك.',
  previewOffline: 'المعاينة تحتاج اتصالًا بالإنترنت.',
  download: 'نزّل ({size})',
  progress: 'يُنزَّل… {got} من {size}',
  progressLabel: 'تنزيل {name}',
  cancel: 'أوقف التنزيل',
  resume: 'تابع التنزيل',
  partial: 'نُزّل منها {got} من {size}، وما نُزّل محفوظ.',
  retry: 'أعد المحاولة',
  errIntegrity: 'وصل ملف لا يطابق بصمته المحفوظة في التطبيق، فلم يُحفظ وتوقف التنزيل.',
  errNetwork: 'تعذّر إكمال التنزيل الآن. ما نُزّل محفوظ، وتتابع متى شئت.',
  errOffline: 'لا اتصال الآن، والتنزيل يحتاج الإنترنت.',
  errQuota: 'لا تتسع مساحة جهازك لهذه الطبعة الآن.',
  errStorage: 'تعذّر الحفظ على جهازك.',
  errManifest: 'بصمات هذه الطبعة ليست في التطبيق، فلا تُنزَّل.',
  errUnavailable: 'ملفات هذه الطبعة غير متاحة على خادمنا الآن. ما نُزّل محفوظ، وتعيد المحاولة لاحقًا.',
  ready: 'على جهازك، وتعمل بلا إنترنت.',
  readyOnline: 'على جهازك. وكلمات صفحاتها تصل من خادمنا مع الاتصال.',
  syncing: 'تُجهَّز كلمات الصفحات…',
  wordsFailed: 'تعذّر تجهيز كلمات الصفحات الآن، ويُعاد مع الاتصال.',
  deleteIt: 'احذف من جهازي',
  deleteConfirm: 'هل تحذف {name} من جهازك؟ وتعود القراءة إلى «نص المصحف بلا صفحات».',
  keep: 'أبقِها',
  sizeNote: 'كل طبعة تنزيل تختاره أنت، وحجمها مكتوب قبله. وكل ملف يُطابَق ببصمته قبل حفظه وقبل عرضه.',
  qcfText: 'بخط صفحات طبعة ١٤٢٢هـ',
  qcfTextNote: 'كلمات المجمع نفسها بخط صفحات المصحف حين تطابقها حرفًا بحرف، وإلا فبخط المجمع. تحتاج اتصالًا ما لم تكن الطبعة على جهازك.',
  muallimNote: 'ملاحظة على تلاوة المعلّم',
  muallimLabel: 'تلاوة المعلّم، الآية {aya}، {sura}',
}

const en: PkgStrings = {
  size: 'Size {size}',
  preview: 'Preview',
  previewHide: 'Hide the preview',
  previewNote: 'A page of this print from the internet; nothing of it is kept on your device.',
  previewOffline: 'The preview needs an internet connection.',
  download: 'Download ({size})',
  progress: 'Downloading… {got} of {size}',
  progressLabel: 'Downloading {name}',
  cancel: 'Stop the download',
  resume: 'Continue the download',
  partial: '{got} of {size} downloaded, and kept.',
  retry: 'Try again',
  errIntegrity: 'A file arrived that does not match the fingerprint kept in the app, so it was not kept and the download stopped.',
  errNetwork: 'The download could not go on just now. What came is kept; continue whenever you like.',
  errOffline: 'No connection now, and the download needs the internet.',
  errQuota: 'Your device has no room for this print right now.',
  errStorage: 'It could not be saved on your device.',
  errManifest: 'This print’s fingerprints are not in the app, so it does not download.',
  errUnavailable: 'This print’s files are not on our server right now. What came is kept; try again later.',
  ready: 'On your device, and works with no internet.',
  readyOnline: 'On your device. Its pages’ words come from our server when online.',
  syncing: 'Preparing the pages’ words…',
  wordsFailed: 'The pages’ words could not be prepared now; this is tried again when online.',
  deleteIt: 'Delete from my device',
  deleteConfirm: 'Delete {name} from your device? Reading goes back to «Mushaf text without pages».',
  keep: 'Keep it',
  sizeNote: 'Each print is a download you choose, its size written first. Every file is matched to its fingerprint before it is kept and before it is shown.',
  qcfText: 'In the 1422 AH print’s page script',
  qcfTextNote: 'The Complex’s own words in the mushaf’s page script where they match letter for letter, else in the Complex’s font. Needs a connection unless the print is on your device.',
  muallimNote: 'A note on the teacher’s recitation',
  muallimLabel: 'The teacher’s recitation, ayah {aya}, {sura}',
}

const machine = (o: Partial<PkgStrings>): PkgStrings => ({ ...en, ...o })

const PKG_BASE: Record<BaseLang, PkgStrings> = {
  ar,
  en,
  ur: machine({
    size: 'حجم {size}', preview: 'جھلک', previewHide: 'جھلک چھپائیں', previewNote: 'اس طباعت کا ایک صفحہ انٹرنیٹ سے؛ اس کا کچھ بھی آپ کے آلے پر محفوظ نہیں ہوتا۔', previewOffline: 'جھلک کے لیے انٹرنیٹ چاہیے۔',
    download: 'ڈاؤن لوڈ ({size})', progress: 'ڈاؤن لوڈ… {got} از {size}', progressLabel: '{name} کا ڈاؤن لوڈ', cancel: 'ڈاؤن لوڈ روکیں', resume: 'ڈاؤن لوڈ جاری رکھیں', partial: '{size} میں سے {got} ڈاؤن لوڈ ہو کر محفوظ ہے۔', retry: 'دوبارہ کوشش کریں',
    errIntegrity: 'ایک فائل ایپ میں محفوظ نشان سے مطابقت نہیں رکھتی تھی، اس لیے محفوظ نہیں ہوئی اور ڈاؤن لوڈ رک گیا۔', errNetwork: 'ڈاؤن لوڈ ابھی جاری نہ رہ سکا۔ جو آیا وہ محفوظ ہے، جب چاہیں جاری رکھیں۔', errOffline: 'ابھی رابطہ نہیں، اور ڈاؤن لوڈ کے لیے انٹرنیٹ چاہیے۔', errQuota: 'آپ کے آلے میں ابھی اس طباعت کی جگہ نہیں۔', errStorage: 'آپ کے آلے پر محفوظ نہ ہو سکا۔', errManifest: 'اس طباعت کے نشان ایپ میں نہیں، اس لیے ڈاؤن لوڈ نہیں ہوتی۔', errUnavailable: 'اس طباعت کی فائلیں ابھی ہمارے سرور پر دستیاب نہیں۔ جو آیا وہ محفوظ ہے؛ بعد میں دوبارہ کوشش کریں۔',
    ready: 'آپ کے آلے پر، اور بغیر انٹرنیٹ چلتی ہے۔', readyOnline: 'آپ کے آلے پر۔ اس کے صفحات کے الفاظ رابطے کے ساتھ ہمارے سرور سے آتے ہیں۔', syncing: 'صفحات کے الفاظ تیار ہو رہے ہیں…', wordsFailed: 'صفحات کے الفاظ ابھی تیار نہ ہو سکے؛ رابطے پر دوبارہ کوشش ہوگی۔',
    deleteIt: 'میرے آلے سے حذف کریں', deleteConfirm: '{name} آپ کے آلے سے حذف کریں؟ پڑھنا «صفحات کے بغیر مصحف کا متن» پر لوٹ آئے گا۔', keep: 'رہنے دیں', sizeNote: 'ہر طباعت آپ کا چنا ہوا ڈاؤن لوڈ ہے، اس کا حجم پہلے لکھا ہے۔ ہر فائل محفوظ کرنے اور دکھانے سے پہلے اپنے نشان سے ملائی جاتی ہے۔',
    qcfText: '۱۴۲۲ھ کی طباعت کے صفحات کے خط میں', qcfTextNote: 'مجمع کے اپنے الفاظ مصحف کے صفحات کے خط میں جہاں حرف بحرف مطابق ہوں، ورنہ مجمع کے خط میں۔ رابطہ چاہیے جب تک طباعت آپ کے آلے پر نہ ہو۔',
    muallimNote: 'معلّم کی تلاوت پر ایک نوٹ', muallimLabel: 'معلّم کی تلاوت، آیت {aya}، {sura}',
  }),
  id: machine({
    size: 'Ukuran {size}', preview: 'Pratinjau', previewHide: 'Sembunyikan pratinjau', previewNote: 'Satu halaman cetakan ini dari internet; tidak ada yang disimpan di perangkat Anda.', previewOffline: 'Pratinjau memerlukan koneksi internet.',
    download: 'Unduh ({size})', progress: 'Mengunduh… {got} dari {size}', progressLabel: 'Mengunduh {name}', cancel: 'Hentikan unduhan', resume: 'Lanjutkan unduhan', partial: '{got} dari {size} terunduh dan tersimpan.', retry: 'Coba lagi',
    errIntegrity: 'Sebuah berkas tidak cocok dengan sidik yang disimpan di aplikasi, jadi tidak disimpan dan unduhan berhenti.', errNetwork: 'Unduhan tidak dapat dilanjutkan saat ini. Yang sudah datang tersimpan; lanjutkan kapan saja.', errOffline: 'Tidak ada koneksi sekarang, dan unduhan memerlukan internet.', errQuota: 'Perangkat Anda tidak punya ruang untuk cetakan ini sekarang.', errStorage: 'Tidak dapat disimpan di perangkat Anda.', errManifest: 'Sidik cetakan ini tidak ada di aplikasi, jadi tidak diunduh.', errUnavailable: 'Berkas cetakan ini belum tersedia di server kami. Yang sudah datang tersimpan; coba lagi nanti.',
    ready: 'Di perangkat Anda, dan berfungsi tanpa internet.', readyOnline: 'Di perangkat Anda. Kata-kata halamannya datang dari server kami saat daring.', syncing: 'Menyiapkan kata-kata halaman…', wordsFailed: 'Kata-kata halaman belum dapat disiapkan; dicoba lagi saat daring.',
    deleteIt: 'Hapus dari perangkat saya', deleteConfirm: 'Hapus {name} dari perangkat Anda? Bacaan kembali ke «Teks mushaf tanpa halaman».', keep: 'Biarkan', sizeNote: 'Setiap cetakan adalah unduhan pilihan Anda, ukurannya tertulis lebih dulu. Setiap berkas dicocokkan dengan sidiknya sebelum disimpan dan ditampilkan.',
    qcfText: 'Dengan huruf halaman cetakan 1422 H', qcfTextNote: 'Kata-kata Kompleks sendiri dengan huruf halaman mushaf bila cocok huruf demi huruf, jika tidak dengan fon Kompleks. Perlu koneksi kecuali cetakan ada di perangkat Anda.',
    muallimNote: 'Catatan tentang bacaan guru', muallimLabel: 'Bacaan guru, ayat {aya}, {sura}',
  }),
  ms: machine({
    size: 'Saiz {size}', preview: 'Pratonton', previewHide: 'Sembunyikan pratonton', previewNote: 'Satu halaman cetakan ini daripada internet; tiada yang disimpan pada peranti anda.', previewOffline: 'Pratonton memerlukan sambungan internet.',
    download: 'Muat turun ({size})', progress: 'Memuat turun… {got} daripada {size}', progressLabel: 'Memuat turun {name}', cancel: 'Hentikan muat turun', resume: 'Teruskan muat turun', partial: '{got} daripada {size} dimuat turun dan disimpan.', retry: 'Cuba lagi',
    errIntegrity: 'Satu fail tidak sepadan dengan cap yang disimpan dalam aplikasi, jadi tidak disimpan dan muat turun berhenti.', errNetwork: 'Muat turun tidak dapat diteruskan buat masa ini. Yang sudah tiba disimpan; teruskan bila-bila masa.', errOffline: 'Tiada sambungan sekarang, dan muat turun memerlukan internet.', errQuota: 'Peranti anda tiada ruang untuk cetakan ini sekarang.', errStorage: 'Tidak dapat disimpan pada peranti anda.', errManifest: 'Cap cetakan ini tiada dalam aplikasi, jadi ia tidak dimuat turun.', errUnavailable: 'Fail cetakan ini tiada di pelayan kami buat masa ini. Yang sudah tiba disimpan; cuba lagi nanti.',
    ready: 'Pada peranti anda, dan berfungsi tanpa internet.', readyOnline: 'Pada peranti anda. Perkataan halamannya datang daripada pelayan kami semasa dalam talian.', syncing: 'Menyediakan perkataan halaman…', wordsFailed: 'Perkataan halaman belum dapat disediakan; dicuba lagi semasa dalam talian.',
    deleteIt: 'Padam daripada peranti saya', deleteConfirm: 'Padam {name} daripada peranti anda? Bacaan kembali kepada «Teks mushaf tanpa halaman».', keep: 'Kekalkan', sizeNote: 'Setiap cetakan ialah muat turun pilihan anda, saiznya ditulis dahulu. Setiap fail dipadankan dengan capnya sebelum disimpan dan dipaparkan.',
    qcfText: 'Dengan tulisan halaman cetakan 1422 H', qcfTextNote: 'Perkataan Kompleks sendiri dengan tulisan halaman mushaf apabila sepadan huruf demi huruf, jika tidak dengan fon Kompleks. Perlu sambungan kecuali cetakan ada pada peranti anda.',
    muallimNote: 'Catatan tentang bacaan guru', muallimLabel: 'Bacaan guru, ayat {aya}, {sura}',
  }),
  tr: machine({
    size: 'Boyut {size}', preview: 'Önizleme', previewHide: 'Önizlemeyi gizle', previewNote: 'Bu baskıdan internetten bir sayfa; hiçbir şey cihazınızda saklanmaz.', previewOffline: 'Önizleme için internet bağlantısı gerekir.',
    download: 'İndir ({size})', progress: 'İndiriliyor… {got} / {size}', progressLabel: '{name} indiriliyor', cancel: 'İndirmeyi durdur', resume: 'İndirmeye devam et', partial: '{size} içinden {got} indirildi ve saklandı.', retry: 'Yeniden dene',
    errIntegrity: 'Uygulamada saklanan parmak izine uymayan bir dosya geldi; saklanmadı ve indirme durdu.', errNetwork: 'İndirme şu an sürdürülemedi. Gelenler saklandı; dilediğinizde devam edin.', errOffline: 'Şu an bağlantı yok ve indirme internet gerektirir.', errQuota: 'Cihazınızda şu an bu baskıya yer yok.', errStorage: 'Cihazınıza kaydedilemedi.', errManifest: 'Bu baskının parmak izleri uygulamada yok, bu yüzden indirilmez.', errUnavailable: 'Bu baskının dosyaları şu an sunucumuzda yok. Gelenler saklandı; daha sonra yeniden deneyin.',
    ready: 'Cihazınızda ve internetsiz çalışır.', readyOnline: 'Cihazınızda. Sayfalarının kelimeleri çevrimiçiyken sunucumuzdan gelir.', syncing: 'Sayfa kelimeleri hazırlanıyor…', wordsFailed: 'Sayfa kelimeleri şu an hazırlanamadı; çevrimiçiyken yeniden denenir.',
    deleteIt: 'Cihazımdan sil', deleteConfirm: '{name} cihazınızdan silinsin mi? Okuma «Sayfasız mushaf metni»ne döner.', keep: 'Kalsın', sizeNote: 'Her baskı sizin seçtiğiniz bir indirmedir, boyutu önce yazılır. Her dosya saklanmadan ve gösterilmeden önce parmak iziyle eşleştirilir.',
    qcfText: '1422 H baskısının sayfa yazısıyla', qcfTextNote: 'Kompleksin kendi kelimeleri, harfi harfine uyduğunda mushafın sayfa yazısıyla, yoksa Kompleksin yazı tipiyle. Baskı cihazınızda değilse bağlantı gerekir.',
    muallimNote: 'Muallim kıraati hakkında bir not', muallimLabel: 'Muallim kıraati, ayet {aya}, {sura}',
  }),
  fr: machine({
    size: 'Taille {size}', preview: 'Aperçu', previewHide: 'Masquer l’aperçu', previewNote: 'Une page de cette édition depuis internet ; rien n’est gardé sur votre appareil.', previewOffline: 'L’aperçu demande une connexion internet.',
    download: 'Télécharger ({size})', progress: 'Téléchargement… {got} sur {size}', progressLabel: 'Téléchargement de {name}', cancel: 'Arrêter le téléchargement', resume: 'Reprendre le téléchargement', partial: '{got} sur {size} téléchargés, et gardés.', retry: 'Réessayer',
    errIntegrity: 'Un fichier ne correspondait pas à l’empreinte gardée dans l’application : il n’a pas été gardé et le téléchargement s’est arrêté.', errNetwork: 'Le téléchargement n’a pas pu continuer pour l’instant. Ce qui est arrivé est gardé ; reprenez quand vous voulez.', errOffline: 'Pas de connexion pour l’instant, et le téléchargement demande internet.', errQuota: 'Votre appareil n’a pas la place pour cette édition maintenant.', errStorage: 'L’enregistrement sur votre appareil a échoué.', errManifest: 'Les empreintes de cette édition ne sont pas dans l’application : elle ne se télécharge pas.', errUnavailable: 'Les fichiers de cette édition ne sont pas sur notre serveur pour l’instant. Ce qui est arrivé est gardé ; réessayez plus tard.',
    ready: 'Sur votre appareil, et fonctionne sans internet.', readyOnline: 'Sur votre appareil. Les mots de ses pages viennent de notre serveur en ligne.', syncing: 'Préparation des mots des pages…', wordsFailed: 'Les mots des pages n’ont pas pu être préparés ; nouvel essai en ligne.',
    deleteIt: 'Supprimer de mon appareil', deleteConfirm: 'Supprimer {name} de votre appareil ? La lecture revient au « Texte du Mushaf sans pages ».', keep: 'La garder', sizeNote: 'Chaque édition est un téléchargement que vous choisissez, sa taille écrite avant. Chaque fichier est comparé à son empreinte avant d’être gardé et affiché.',
    qcfText: 'Dans l’écriture des pages de l’édition 1422 H', qcfTextNote: 'Les mots mêmes du Complexe dans l’écriture des pages du mushaf là où ils concordent lettre pour lettre, sinon dans la police du Complexe. Demande une connexion sauf si l’édition est sur votre appareil.',
    muallimNote: 'Une remarque sur la récitation d’enseignement', muallimLabel: 'Récitation d’enseignement, verset {aya}, {sura}',
  }),
  es: machine({
    size: 'Tamaño {size}', preview: 'Vista previa', previewHide: 'Ocultar la vista previa', previewNote: 'Una página de esta edición desde internet; nada se guarda en tu dispositivo.', previewOffline: 'La vista previa necesita conexión a internet.',
    download: 'Descargar ({size})', progress: 'Descargando… {got} de {size}', progressLabel: 'Descargando {name}', cancel: 'Detener la descarga', resume: 'Continuar la descarga', partial: '{got} de {size} descargados y guardados.', retry: 'Reintentar',
    errIntegrity: 'Llegó un archivo que no coincide con la huella guardada en la aplicación; no se guardó y la descarga se detuvo.', errNetwork: 'La descarga no pudo continuar por ahora. Lo recibido está guardado; continúa cuando quieras.', errOffline: 'No hay conexión ahora, y la descarga necesita internet.', errQuota: 'Tu dispositivo no tiene espacio para esta edición ahora.', errStorage: 'No se pudo guardar en tu dispositivo.', errManifest: 'Las huellas de esta edición no están en la aplicación, así que no se descarga.', errUnavailable: 'Los archivos de esta edición no están en nuestro servidor por ahora. Lo recibido está guardado; inténtalo más tarde.',
    ready: 'En tu dispositivo, y funciona sin internet.', readyOnline: 'En tu dispositivo. Las palabras de sus páginas llegan de nuestro servidor con conexión.', syncing: 'Preparando las palabras de las páginas…', wordsFailed: 'No se pudieron preparar las palabras de las páginas; se reintentará con conexión.',
    deleteIt: 'Borrar de mi dispositivo', deleteConfirm: '¿Borrar {name} de tu dispositivo? La lectura vuelve al «Texto del Mushaf sin páginas».', keep: 'Conservarla', sizeNote: 'Cada edición es una descarga que tú eliges, con su tamaño escrito antes. Cada archivo se compara con su huella antes de guardarse y de mostrarse.',
    qcfText: 'Con la escritura de las páginas de la edición 1422 H', qcfTextNote: 'Las palabras del propio Complejo con la escritura de las páginas del mushaf donde coinciden letra por letra; si no, con la fuente del Complejo. Necesita conexión salvo que la edición esté en tu dispositivo.',
    muallimNote: 'Una nota sobre la recitación de enseñanza', muallimLabel: 'Recitación de enseñanza, aleya {aya}, {sura}',
  }),
  bn: machine({
    size: 'আকার {size}', preview: 'পূর্বদর্শন', previewHide: 'পূর্বদর্শন লুকান', previewNote: 'ইন্টারনেট থেকে এই সংস্করণের একটি পৃষ্ঠা; আপনার ডিভাইসে কিছুই রাখা হয় না।', previewOffline: 'পূর্বদর্শনের জন্য ইন্টারনেট সংযোগ দরকার।',
    download: 'ডাউনলোড ({size})', progress: 'ডাউনলোড হচ্ছে… {size}-এর {got}', progressLabel: '{name} ডাউনলোড', cancel: 'ডাউনলোড থামান', resume: 'ডাউনলোড চালিয়ে যান', partial: '{size}-এর {got} ডাউনলোড হয়ে রাখা আছে।', retry: 'আবার চেষ্টা করুন',
    errIntegrity: 'একটি ফাইল অ্যাপে রাখা ছাপের সাথে মেলেনি, তাই রাখা হয়নি এবং ডাউনলোড থেমেছে।', errNetwork: 'ডাউনলোড এখন চালিয়ে যাওয়া গেল না। যা এসেছে তা রাখা আছে; যখন খুশি চালিয়ে যান।', errOffline: 'এখন সংযোগ নেই, আর ডাউনলোডে ইন্টারনেট লাগে।', errQuota: 'আপনার ডিভাইসে এখন এই সংস্করণের জায়গা নেই।', errStorage: 'আপনার ডিভাইসে রাখা গেল না।', errManifest: 'এই সংস্করণের ছাপ অ্যাপে নেই, তাই ডাউনলোড হয় না।', errUnavailable: 'এই সংস্করণের ফাইলগুলো এখন আমাদের সার্ভারে নেই। যা এসেছে তা রাখা আছে; পরে আবার চেষ্টা করুন।',
    ready: 'আপনার ডিভাইসে, এবং ইন্টারনেট ছাড়া চলে।', readyOnline: 'আপনার ডিভাইসে। এর পৃষ্ঠার শব্দ অনলাইনে আমাদের সার্ভার থেকে আসে।', syncing: 'পৃষ্ঠার শব্দ প্রস্তুত হচ্ছে…', wordsFailed: 'পৃষ্ঠার শব্দ এখন প্রস্তুত করা গেল না; অনলাইনে আবার চেষ্টা হবে।',
    deleteIt: 'আমার ডিভাইস থেকে মুছুন', deleteConfirm: '{name} আপনার ডিভাইস থেকে মুছবেন? পড়া «পৃষ্ঠা ছাড়া মুসহাফের পাঠ»-এ ফিরবে।', keep: 'রাখুন', sizeNote: 'প্রতিটি সংস্করণ আপনার বেছে নেওয়া ডাউনলোড, আকার আগে লেখা। প্রতিটি ফাইল রাখার ও দেখানোর আগে তার ছাপের সাথে মেলানো হয়।',
    qcfText: '১৪২২ হি. সংস্করণের পৃষ্ঠার লিপিতে', qcfTextNote: 'কমপ্লেক্সের নিজের শব্দ মুসহাফের পৃষ্ঠার লিপিতে যেখানে অক্ষরে অক্ষরে মেলে, নইলে কমপ্লেক্সের ফন্টে। সংস্করণ ডিভাইসে না থাকলে সংযোগ লাগে।',
    muallimNote: 'শিক্ষাদান তিলাওয়াত নিয়ে একটি মন্তব্য', muallimLabel: 'শিক্ষাদান তিলাওয়াত, আয়াত {aya}, {sura}',
  }),
  hi: machine({
    size: 'आकार {size}', preview: 'झलक', previewHide: 'झलक छिपाएँ', previewNote: 'इंटरनेट से इस संस्करण का एक पृष्ठ; आपके डिवाइस पर कुछ नहीं रखा जाता।', previewOffline: 'झलक के लिए इंटरनेट कनेक्शन चाहिए।',
    download: 'डाउनलोड ({size})', progress: 'डाउनलोड… {size} में से {got}', progressLabel: '{name} का डाउनलोड', cancel: 'डाउनलोड रोकें', resume: 'डाउनलोड जारी रखें', partial: '{size} में से {got} डाउनलोड होकर रखा है।', retry: 'फिर कोशिश करें',
    errIntegrity: 'एक फ़ाइल ऐप में रखी छाप से मेल नहीं खाई, इसलिए रखी नहीं गई और डाउनलोड रुक गया।', errNetwork: 'डाउनलोड अभी जारी नहीं रह सका। जो आया वह सुरक्षित है; जब चाहें जारी रखें।', errOffline: 'अभी कनेक्शन नहीं, और डाउनलोड को इंटरनेट चाहिए।', errQuota: 'आपके डिवाइस में अभी इस संस्करण की जगह नहीं।', errStorage: 'आपके डिवाइस पर सहेजा न जा सका।', errManifest: 'इस संस्करण की छापें ऐप में नहीं, इसलिए डाउनलोड नहीं होता।', errUnavailable: 'इस संस्करण की फ़ाइलें अभी हमारे सर्वर पर नहीं हैं। जो आया वह सुरक्षित है; बाद में फिर कोशिश करें।',
    ready: 'आपके डिवाइस पर, और बिना इंटरनेट चलता है।', readyOnline: 'आपके डिवाइस पर। इसके पृष्ठों के शब्द ऑनलाइन हमारे सर्वर से आते हैं।', syncing: 'पृष्ठों के शब्द तैयार हो रहे हैं…', wordsFailed: 'पृष्ठों के शब्द अभी तैयार न हो सके; ऑनलाइन होने पर फिर कोशिश होगी।',
    deleteIt: 'मेरे डिवाइस से हटाएँ', deleteConfirm: '{name} आपके डिवाइस से हटाएँ? पढ़ना «पृष्ठों के बिना मुसहफ़ का पाठ» पर लौटेगा।', keep: 'रहने दें', sizeNote: 'हर संस्करण आपका चुना डाउनलोड है, उसका आकार पहले लिखा है। हर फ़ाइल रखने और दिखाने से पहले अपनी छाप से मिलाई जाती है।',
    qcfText: '1422 हि. संस्करण की पृष्ठ लिपि में', qcfTextNote: 'कॉम्प्लेक्स के अपने शब्द मुसहफ़ की पृष्ठ लिपि में जहाँ अक्षरशः मेल खाएँ, वरना कॉम्प्लेक्स के फ़ॉन्ट में। संस्करण डिवाइस पर न हो तो कनेक्शन चाहिए।',
    muallimNote: 'शिक्षण तिलावत पर एक टिप्पणी', muallimLabel: 'शिक्षण तिलावत, आयत {aya}, {sura}',
  }),
}
export const PKG: Record<Lang, PkgStrings> = withPacks<PkgStrings>('web/src/quran/mushaf/package-strings.ts#PKG', PKG_BASE)
