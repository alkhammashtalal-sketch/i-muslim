// «القرّاء» and «التنزيلات» in the premium design (relay/w1/topics/reciters-premium.md B22, with its addendum 03:05),
// behind VITE_POLISH_RECITERS: their new interface words, labels only, in all 32 languages here (CLAUDE.md §4, in the
// same work). They live in this module alone, which only the premium chunk reads, so a build with the switch off carries
// none of them (no block in the 22 packs: the Android folder's limit, worker/test/budget-0072-add160.test.ts). Arabic
// and English written for the screens, short and calm (CLAUDE.md §11: no exclamation, nothing of marketing); the other
// thirty machine-translated like the rest of the interface, with each language's own words for «download», «reciter»
// and «mobile data» as its pack already has them. No ayah and no hadith is here: «الفاتحة» is the sura's name, and the
// sample is the reciter's own recording (source و, mp3quran). Counts are written as labels («على جهازك {n}»,
// "Downloaded: {n}"), so no language needs plural forms. {n} a number in the language's digits, {name} a reciter's name.
import type { Lang } from '../../../../../shared/api'

export type RecitersPremiumText = {
  /** above the chosen reciter's name on the card */
  now: string
  /** the gold button on the card: his recording of al-Fatiha */
  sample: string
  /** the same button while the sample plays */
  sampleStop: string
  /** a row's ▷ (its name; aria-pressed says whether it plays) */
  sampleOf: string
  /** in a reciter's row, in green, when he has suras on the device */
  downloadedN: string
  /** «التنزيل على الواي فاي فقط» and the line under it */
  wifiTitle: string
  wifiSub: string
  /** a queue paused on mobile data, waiting for Wi-Fi */
  wifiWaiting: string
  /** in the confirmation, instead of the mobile-data warning, while the switch is on */
  wifiConfirm: string
  /** under the count in the gold ring */
  ringLabel: string
  /** under the total */
  offline: string
  /** the heading of the download in progress (for screen readers) */
  active: string
  /** the heading of the reciters' rows */
  byReciter: string
  /** the empty page */
  emptyTitle: string
  emptyBody: string
  emptyMushaf: string
  emptyPick: string
}

const ar: RecitersPremiumText = {
  now: 'قارئك الآن',
  sample: 'استمع لنموذج: الفاتحة',
  sampleStop: 'أوقف النموذج',
  sampleOf: 'نموذج الفاتحة بصوت {name}',
  downloadedN: 'على جهازك {n}',
  wifiTitle: 'التنزيل على الواي فاي فقط',
  wifiSub: 'يقف إذا كنت على بيانات الجوال، ويُكمل حين تتصل بالواي فاي',
  wifiWaiting: 'ينتظر الواي فاي ليُكمل',
  wifiConfirm: 'أنت على بيانات الجوال، فيبدأ التنزيل حين تتصل بالواي فاي.',
  ringLabel: 'السور',
  offline: 'تُسمع بلا إنترنت، ولا تُحذف وحدها.',
  active: 'التنزيل الجاري',
  byReciter: 'حسب القارئ',
  emptyTitle: 'لا تلاوة على جهازك بعد',
  emptyBody: 'احفظ على جهازك سورة من «استمع» في صفحتها، أو المصحف كاملًا من صفحة القرّاء، وتسمعها بلا إنترنت.',
  emptyMushaf: 'نزّل المصحف كاملًا',
  emptyPick: 'اختر القارئ',
}

const en: RecitersPremiumText = {
  now: 'Your reciter now',
  sample: 'Hear a sample: Al-Fatiha',
  sampleStop: 'Stop the sample',
  sampleOf: 'Al-Fatiha sample in the voice of {name}',
  downloadedN: 'Downloaded: {n}',
  wifiTitle: 'Download on Wi-Fi only',
  wifiSub: 'Pauses on mobile data, and goes on when you are on Wi-Fi',
  wifiWaiting: 'Waiting for Wi-Fi to go on',
  wifiConfirm: 'You are on mobile data, so the download will start when you are on Wi-Fi.',
  ringLabel: 'Suras downloaded',
  offline: 'They play offline, and are never removed on their own.',
  active: 'Downloading now',
  byReciter: 'By reciter',
  emptyTitle: 'No recitation downloaded yet',
  emptyBody: 'Download a sura from "Listen" on its page, or the whole Quran from the reciters page, and hear it offline.',
  emptyMushaf: 'Download the whole Quran',
  emptyPick: 'Choose the reciter',
}

const ur: RecitersPremiumText = {
  now: 'آپ کے موجودہ قاری',
  sample: 'نمونہ سنیں: الفاتحہ',
  sampleStop: 'نمونہ روکیں',
  sampleOf: '{name} کی آواز میں الفاتحہ کا نمونہ',
  downloadedN: 'ڈاؤن لوڈ: {n}',
  wifiTitle: 'صرف وائی فائی پر ڈاؤن لوڈ',
  wifiSub: 'موبائل ڈیٹا پر رک جاتا ہے، اور وائی فائی سے جڑتے ہی جاری ہو جاتا ہے',
  wifiWaiting: 'جاری رکھنے کے لیے وائی فائی کا انتظار ہے',
  wifiConfirm: 'آپ موبائل ڈیٹا پر ہیں، اس لیے ڈاؤن لوڈ وائی فائی سے جڑنے پر شروع ہوگا۔',
  ringLabel: 'ڈاؤن لوڈ شدہ سورتیں',
  offline: 'یہ بغیر کنکشن سنی جاتی ہیں، اور خود سے حذف نہیں ہوتیں۔',
  active: 'جاری ڈاؤن لوڈ',
  byReciter: 'قاری کے لحاظ سے',
  emptyTitle: 'ابھی کوئی تلاوت ڈاؤن لوڈ نہیں ہوئی',
  emptyBody: 'سورت کے صفحے پر «سنیں» سے سورت، یا قاریوں کے صفحے سے پورا قرآن ڈاؤن لوڈ کریں، اور بغیر کنکشن سنیں۔',
  emptyMushaf: 'پورا قرآن ڈاؤن لوڈ کریں',
  emptyPick: 'قاری منتخب کریں',
}

const id: RecitersPremiumText = {
  now: 'Qari Anda sekarang',
  sample: 'Dengarkan contoh: Al-Fatihah',
  sampleStop: 'Hentikan contoh',
  sampleOf: 'Contoh Al-Fatihah dengan suara {name}',
  downloadedN: 'Diunduh: {n}',
  wifiTitle: 'Unduh hanya lewat Wi-Fi',
  wifiSub: 'Berhenti saat memakai data seluler, dan lanjut saat terhubung ke Wi-Fi',
  wifiWaiting: 'Menunggu Wi-Fi untuk melanjutkan',
  wifiConfirm: 'Anda memakai data seluler, jadi unduhan dimulai saat Anda terhubung ke Wi-Fi.',
  ringLabel: 'Surah diunduh',
  offline: 'Dapat didengar tanpa koneksi, dan tidak terhapus dengan sendirinya.',
  active: 'Sedang diunduh',
  byReciter: 'Menurut qari',
  emptyTitle: 'Belum ada bacaan yang diunduh',
  emptyBody: 'Unduh surah dari «Dengarkan» di halamannya, atau seluruh Al-Qur’an dari halaman qari, lalu dengarkan tanpa koneksi.',
  emptyMushaf: 'Unduh seluruh Al-Qur’an',
  emptyPick: 'Pilih qari',
}

const ms: RecitersPremiumText = {
  now: 'Qari anda sekarang',
  sample: 'Dengar contoh: Al-Fatihah',
  sampleStop: 'Hentikan contoh',
  sampleOf: 'Contoh Al-Fatihah dengan suara {name}',
  downloadedN: 'Dimuat turun: {n}',
  wifiTitle: 'Muat turun melalui Wi-Fi sahaja',
  wifiSub: 'Berhenti apabila menggunakan data mudah alih, dan bersambung apabila anda di Wi-Fi',
  wifiWaiting: 'Menunggu Wi-Fi untuk bersambung',
  wifiConfirm: 'Anda menggunakan data mudah alih, jadi muat turun bermula apabila anda di Wi-Fi.',
  ringLabel: 'Surah dimuat turun',
  offline: 'Boleh didengar tanpa sambungan, dan tidak terpadam dengan sendirinya.',
  active: 'Sedang dimuat turun',
  byReciter: 'Mengikut qari',
  emptyTitle: 'Belum ada bacaan dimuat turun',
  emptyBody: 'Muat turun surah daripada «Dengar» di halamannya, atau seluruh al-Quran daripada halaman qari, dan dengarlah tanpa sambungan.',
  emptyMushaf: 'Muat turun seluruh al-Quran',
  emptyPick: 'Pilih qari',
}

const tr: RecitersPremiumText = {
  now: 'Şu anki kâriniz',
  sample: 'Örnek dinle: Fâtiha',
  sampleStop: 'Örneği durdur',
  sampleOf: '{name} sesiyle Fâtiha örneği',
  downloadedN: 'İndirilen: {n}',
  wifiTitle: 'Yalnızca Wi-Fi ile indir',
  wifiSub: 'Mobil veride durur, Wi-Fi’a bağlanınca devam eder',
  wifiWaiting: 'Devam etmek için Wi-Fi bekleniyor',
  wifiConfirm: 'Mobil verideyiniz; indirme Wi-Fi’a bağlandığınızda başlar.',
  ringLabel: 'İndirilen sure',
  offline: 'Bağlantısız dinlenir ve kendiliğinden silinmez.',
  active: 'Süren indirme',
  byReciter: 'Kâriye göre',
  emptyTitle: 'Henüz indirilen tilavet yok',
  emptyBody: 'Bir sureyi sayfasındaki «Dinle» bölümünden, Kur’an’ın tamamını kâriler sayfasından indirin ve bağlantısız dinleyin.',
  emptyMushaf: 'Kur’an’ın tamamını indir',
  emptyPick: 'Kâriyi seç',
}

const fr: RecitersPremiumText = {
  now: 'Votre récitateur actuel',
  sample: 'Écouter un extrait : Al-Fâtiha',
  sampleStop: 'Arrêter l’extrait',
  sampleOf: 'Extrait d’Al-Fâtiha de la voix de {name}',
  downloadedN: 'Téléchargées : {n}',
  wifiTitle: 'Télécharger en Wi-Fi uniquement',
  wifiSub: 'S’arrête sur les données mobiles et reprend quand vous êtes en Wi-Fi',
  wifiWaiting: 'En attente du Wi-Fi pour reprendre',
  wifiConfirm: 'Vous êtes sur les données mobiles : le téléchargement commencera quand vous serez en Wi-Fi.',
  ringLabel: 'Sourates téléchargées',
  offline: 'Elles s’écoutent hors connexion et ne s’effacent jamais d’elles-mêmes.',
  active: 'Téléchargement en cours',
  byReciter: 'Par récitateur',
  emptyTitle: 'Aucune récitation téléchargée pour l’instant',
  emptyBody: 'Téléchargez une sourate depuis « Écouter » sur sa page, ou tout le Coran depuis la page des récitateurs, et écoutez-la hors connexion.',
  emptyMushaf: 'Télécharger tout le Coran',
  emptyPick: 'Choisir le récitateur',
}

const es: RecitersPremiumText = {
  now: 'Tu recitador ahora',
  sample: 'Escuchar una muestra: Al-Fatiha',
  sampleStop: 'Detener la muestra',
  sampleOf: 'Muestra de Al-Fatiha con la voz de {name}',
  downloadedN: 'Descargadas: {n}',
  wifiTitle: 'Descargar solo con Wi-Fi',
  wifiSub: 'Se detiene con datos móviles y sigue cuando estás en Wi-Fi',
  wifiWaiting: 'Esperando el Wi-Fi para seguir',
  wifiConfirm: 'Estás usando datos móviles, así que la descarga empezará cuando estés en Wi-Fi.',
  ringLabel: 'Suras descargadas',
  offline: 'Se escuchan sin conexión y nunca se borran solas.',
  active: 'Descarga en curso',
  byReciter: 'Por recitador',
  emptyTitle: 'Aún no hay recitaciones descargadas',
  emptyBody: 'Descarga una sura desde «Escuchar» en su página, o todo el Corán desde la página de recitadores, y escúchala sin conexión.',
  emptyMushaf: 'Descargar todo el Corán',
  emptyPick: 'Elegir el recitador',
}

const bn: RecitersPremiumText = {
  now: 'আপনার বর্তমান ক্বারী',
  sample: 'নমুনা শুনুন: আল-ফাতিহা',
  sampleStop: 'নমুনা থামান',
  sampleOf: '{name}-এর কণ্ঠে আল-ফাতিহার নমুনা',
  downloadedN: 'ডাউনলোড হয়েছে: {n}',
  wifiTitle: 'শুধু ওয়াই-ফাইতে ডাউনলোড',
  wifiSub: 'মোবাইল ডেটায় থেমে যায়, আর ওয়াই-ফাইতে যুক্ত হলে আবার চলে',
  wifiWaiting: 'চালিয়ে যেতে ওয়াই-ফাইয়ের অপেক্ষায়',
  wifiConfirm: 'আপনি মোবাইল ডেটায় আছেন, তাই ওয়াই-ফাইতে যুক্ত হলে ডাউনলোড শুরু হবে।',
  ringLabel: 'ডাউনলোড করা সূরা',
  offline: 'সংযোগ ছাড়াই শোনা যায়, আর নিজে থেকে মুছে যায় না।',
  active: 'চলমান ডাউনলোড',
  byReciter: 'ক্বারী অনুযায়ী',
  emptyTitle: 'এখনো কোনো তিলাওয়াত ডাউনলোড হয়নি',
  emptyBody: 'সূরার পাতায় «শুনুন» থেকে সূরা, বা ক্বারীদের পাতা থেকে পুরো কুরআন ডাউনলোড করুন, আর সংযোগ ছাড়াই শুনুন।',
  emptyMushaf: 'পুরো কুরআন ডাউনলোড করুন',
  emptyPick: 'ক্বারী বেছে নিন',
}

const hi: RecitersPremiumText = {
  now: 'आपके मौजूदा क़ारी',
  sample: 'नमूना सुनें: अल-फ़ातिहा',
  sampleStop: 'नमूना रोकें',
  sampleOf: '{name} की आवाज़ में अल-फ़ातिहा का नमूना',
  downloadedN: 'डाउनलोड: {n}',
  wifiTitle: 'सिर्फ़ वाई-फ़ाई पर डाउनलोड',
  wifiSub: 'मोबाइल डेटा पर रुक जाता है, और वाई-फ़ाई से जुड़ते ही जारी रहता है',
  wifiWaiting: 'जारी रखने के लिए वाई-फ़ाई का इंतज़ार',
  wifiConfirm: 'आप मोबाइल डेटा पर हैं, इसलिए डाउनलोड वाई-फ़ाई से जुड़ने पर शुरू होगा।',
  ringLabel: 'डाउनलोड की गई सूरहें',
  offline: 'ये बिना कनेक्शन सुनी जाती हैं, और अपने आप नहीं हटतीं।',
  active: 'चल रहा डाउनलोड',
  byReciter: 'क़ारी के अनुसार',
  emptyTitle: 'अभी कोई तिलावत डाउनलोड नहीं हुई',
  emptyBody: 'सूरह के पेज पर «सुनें» से सूरह, या क़ारियों के पेज से पूरा क़ुरआन डाउनलोड करें, और बिना कनेक्शन सुनें।',
  emptyMushaf: 'पूरा क़ुरआन डाउनलोड करें',
  emptyPick: 'क़ारी चुनें',
}

const fa: RecitersPremiumText = {
  now: 'قاری کنونی شما',
  sample: 'شنیدن نمونه: فاتحه',
  sampleStop: 'توقف نمونه',
  sampleOf: 'نمونهٔ فاتحه با صدای {name}',
  downloadedN: 'بارگیری‌شده: {n}',
  wifiTitle: 'بارگیری فقط با وای‌فای',
  wifiSub: 'با دادهٔ همراه متوقف می‌شود، و با اتصال به وای‌فای ادامه می‌یابد',
  wifiWaiting: 'در انتظار وای‌فای برای ادامه',
  wifiConfirm: 'از دادهٔ همراه استفاده می‌کنید، پس بارگیری هنگام اتصال به وای‌فای آغاز می‌شود.',
  ringLabel: 'سوره‌های بارگیری‌شده',
  offline: 'بدون اینترنت شنیده می‌شوند، و خودبه‌خود پاک نمی‌شوند.',
  active: 'بارگیری جاری',
  byReciter: 'بر اساس قاری',
  emptyTitle: 'هنوز تلاوتی بارگیری نشده است',
  emptyBody: 'یک سوره را از «گوش دهید» در صفحه‌اش، یا کل قرآن را از صفحهٔ قاریان بارگیری کنید، و بدون اینترنت بشنوید.',
  emptyMushaf: 'بارگیری کل قرآن',
  emptyPick: 'انتخاب قاری',
}

const ru: RecitersPremiumText = {
  now: 'Ваш чтец сейчас',
  sample: 'Послушать отрывок: аль-Фатиха',
  sampleStop: 'Остановить отрывок',
  sampleOf: 'Аль-Фатиха в исполнении: {name}',
  downloadedN: 'Скачано: {n}',
  wifiTitle: 'Скачивать только по Wi-Fi',
  wifiSub: 'Останавливается на мобильных данных и продолжается, когда вы в сети Wi-Fi',
  wifiWaiting: 'Ожидание Wi-Fi, чтобы продолжить',
  wifiConfirm: 'Вы используете мобильные данные, поэтому скачивание начнётся, когда вы подключитесь к Wi-Fi.',
  ringLabel: 'Скачано сур',
  offline: 'Слушаются без интернета и никогда не удаляются сами.',
  active: 'Идёт скачивание',
  byReciter: 'По чтецам',
  emptyTitle: 'Пока ничего не скачано',
  emptyBody: 'Скачайте суру через «Слушать» на её странице или весь Коран со страницы чтецов, и слушайте без интернета.',
  emptyMushaf: 'Скачать весь Коран',
  emptyPick: 'Выбрать чтеца',
}

const zh: RecitersPremiumText = {
  now: '当前诵读者',
  sample: '试听：《开端章》',
  sampleStop: '停止试听',
  sampleOf: '{name} 诵读的《开端章》试听',
  downloadedN: '已下载：{n}',
  wifiTitle: '仅在 Wi-Fi 下下载',
  wifiSub: '使用移动数据时暂停，连接 Wi-Fi 后继续',
  wifiWaiting: '等待 Wi-Fi 后继续',
  wifiConfirm: '您正在使用移动数据，下载将在连接 Wi-Fi 后开始。',
  ringLabel: '已下载章数',
  offline: '无需联网即可收听，且不会自行删除。',
  active: '正在下载',
  byReciter: '按诵读者',
  emptyTitle: '尚未下载任何诵读',
  emptyBody: '可以在某一章页面的“收听”中下载该章，或在诵读者页面下载整部《古兰经》，无需联网即可收听。',
  emptyMushaf: '下载整部《古兰经》',
  emptyPick: '选择诵读者',
}

const sw: RecitersPremiumText = {
  now: 'Msomaji wako sasa',
  sample: 'Sikiliza mfano: Al-Fatiha',
  sampleStop: 'Simamisha mfano',
  sampleOf: 'Mfano wa Al-Fatiha kwa sauti ya {name}',
  downloadedN: 'Zilizopakuliwa: {n}',
  wifiTitle: 'Pakua kwa Wi-Fi pekee',
  wifiSub: 'Husimama kwenye data ya simu, na huendelea ukiwa kwenye Wi-Fi',
  wifiWaiting: 'Inasubiri Wi-Fi ili kuendelea',
  wifiConfirm: 'Unatumia data ya simu, kwa hivyo upakuaji utaanza ukiwa kwenye Wi-Fi.',
  ringLabel: 'Sura zilizopakuliwa',
  offline: 'Husikilizwa bila mtandao, na hazifutiki zenyewe.',
  active: 'Upakuaji unaoendelea',
  byReciter: 'Kwa msomaji',
  emptyTitle: 'Bado hakuna usomaji uliopakuliwa',
  emptyBody: "Pakua sura kutoka «Sikiliza» kwenye ukurasa wake, au Qur'ani nzima kutoka ukurasa wa wasomaji, na uisikilize bila mtandao.",
  emptyMushaf: "Pakua Qur'ani nzima",
  emptyPick: 'Chagua msomaji',
}

const ha: RecitersPremiumText = {
  now: 'Mai karatunka yanzu',
  sample: 'Saurari samfuri: Al-Fatiha',
  sampleStop: 'Dakatar da samfurin',
  sampleOf: 'Samfurin Al-Fatiha da muryar {name}',
  downloadedN: 'An sauke: {n}',
  wifiTitle: 'Sauke ta Wi-Fi kawai',
  wifiSub: 'Yana tsayawa a kan bayanan wayar hannu, kuma yana ci gaba idan kana kan Wi-Fi',
  wifiWaiting: 'Ana jiran Wi-Fi don ci gaba',
  wifiConfirm: 'Kana kan bayanan wayar hannu, don haka saukewar za ta fara idan kana kan Wi-Fi.',
  ringLabel: 'Surorin da aka sauke',
  offline: 'Ana sauraren su ba tare da intanet ba, kuma ba sa gogewa da kansu.',
  active: 'Saukewa mai gudana',
  byReciter: 'Bisa ga mai karatu',
  emptyTitle: 'Ba a sauke wani karatu ba tukuna',
  emptyBody: "Sauke sura daga «Saurara» a shafinta, ko Alƙur'ani gaba ɗaya daga shafin makaranta, ka saurare ta ba tare da intanet ba.",
  emptyMushaf: "Sauke Alƙur'ani gaba ɗaya",
  emptyPick: 'Zaɓi mai karatu',
}

const de: RecitersPremiumText = {
  now: 'Ihr Rezitator jetzt',
  sample: 'Hörprobe: Al-Fatiha',
  sampleStop: 'Hörprobe beenden',
  sampleOf: 'Hörprobe Al-Fatiha mit der Stimme von {name}',
  downloadedN: 'Heruntergeladen: {n}',
  wifiTitle: 'Nur über WLAN herunterladen',
  wifiSub: 'Hält bei mobilen Daten an und geht im WLAN weiter',
  wifiWaiting: 'Wartet auf WLAN, um weiterzumachen',
  wifiConfirm: 'Sie nutzen mobile Daten, daher beginnt der Download, sobald Sie im WLAN sind.',
  ringLabel: 'Suren heruntergeladen',
  offline: 'Sie spielen ohne Verbindung und werden nie von selbst gelöscht.',
  active: 'Laufender Download',
  byReciter: 'Nach Rezitator',
  emptyTitle: 'Noch keine Rezitation heruntergeladen',
  emptyBody: 'Laden Sie eine Sure über „Anhören“ auf ihrer Seite herunter oder den ganzen Quran über die Seite der Rezitatoren, und hören Sie sie ohne Verbindung.',
  emptyMushaf: 'Den ganzen Quran herunterladen',
  emptyPick: 'Rezitator wählen',
}

const ps: RecitersPremiumText = {
  now: 'ستاسو اوسنی قاري',
  sample: 'نمونه واورئ: فاتحه',
  sampleStop: 'نمونه ودروئ',
  sampleOf: 'د {name} په غږ د فاتحې نمونه',
  downloadedN: 'ښکته شوي: {n}',
  wifiTitle: 'یوازې په وای فای ښکته کول',
  wifiSub: 'په موبایل ډېټا ودرېږي، او چې وای فای ته وصل شئ دوام کوي',
  wifiWaiting: 'د دوام لپاره د وای فای په تمه',
  wifiConfirm: 'تاسو په موبایل ډېټا یاست، نو ښکته کول به هغه وخت پیل شي چې وای فای ته وصل شئ.',
  ringLabel: 'ښکته شوي سورتونه',
  offline: 'پرته له انټرنېټه اورېدل کېږي، او پخپله نه ړنګېږي.',
  active: 'روان ښکته کول',
  byReciter: 'د قاري له مخې',
  emptyTitle: 'تر اوسه هېڅ تلاوت نه دی ښکته شوی',
  emptyBody: 'یو سورت د هغه په مخ کې له «واورئ» څخه ښکته کړئ، یا ټول قرآن د قاریانو له مخ څخه، او پرته له انټرنېټه یې واورئ.',
  emptyMushaf: 'ټول قرآن ښکته کړئ',
  emptyPick: 'قاري وټاکئ',
}

const uz: RecitersPremiumText = {
  now: 'Ҳозирги қорингиз',
  sample: 'Намуна тинглаш: Фотиҳа',
  sampleStop: 'Намунани тўхтатиш',
  sampleOf: '{name} овозида Фотиҳа намунаси',
  downloadedN: 'Юклаб олинган: {n}',
  wifiTitle: 'Фақат Wi-Fi орқали юклаб олиш',
  wifiSub: 'Мобил интернетда тўхтайди, Wi-Fi га уланганда давом этади',
  wifiWaiting: 'Давом этиш учун Wi-Fi кутилмоқда',
  wifiConfirm: 'Мобил интернетдасиз, шунинг учун юклаб олиш Wi-Fi га уланганингизда бошланади.',
  ringLabel: 'Юклаб олинган суралар',
  offline: 'Интернетсиз тингланади ва ўз-ўзидан ўчмайди.',
  active: 'Жорий юклаб олиш',
  byReciter: 'Қорилар бўйича',
  emptyTitle: 'Ҳали ҳеч қандай тиловат юклаб олинмаган',
  emptyBody: 'Сурани унинг саҳифасидаги «Тинглаш»дан ёки бутун Қуръонни қорилар саҳифасидан юклаб олинг ва интернетсиз тингланг.',
  emptyMushaf: 'Бутун Қуръонни юклаб олиш',
  emptyPick: 'Қорини танлаш',
}

const bs: RecitersPremiumText = {
  now: 'Vaš trenutni učač',
  sample: 'Poslušaj uzorak: El-Fatiha',
  sampleStop: 'Zaustavi uzorak',
  sampleOf: 'Uzorak El-Fatihe glasom: {name}',
  downloadedN: 'Preuzeto: {n}',
  wifiTitle: 'Preuzimaj samo preko Wi-Fi mreže',
  wifiSub: 'Zaustavlja se na mobilnim podacima i nastavlja kada ste na Wi-Fi mreži',
  wifiWaiting: 'Čeka se Wi-Fi da se nastavi',
  wifiConfirm: 'Koristite mobilne podatke, pa će preuzimanje početi kada budete na Wi-Fi mreži.',
  ringLabel: 'Preuzete sure',
  offline: 'Slušaju se bez veze i nikada se ne brišu same.',
  active: 'Preuzimanje u toku',
  byReciter: 'Po učaču',
  emptyTitle: 'Još nijedno učenje nije preuzeto',
  emptyBody: "Preuzmite suru preko „Slušaj“ na njenoj stranici ili cijeli Kur'an sa stranice učača, i slušajte bez veze.",
  emptyMushaf: "Preuzmi cijeli Kur'an",
  emptyPick: 'Izaberi učača',
}

const so: RecitersPremiumText = {
  now: 'Akhristahaaga hadda',
  sample: 'Dhegeyso tusaale: Al-Faatixa',
  sampleStop: 'Jooji tusaalaha',
  sampleOf: 'Tusaalaha Al-Faatixa ee codka {name}',
  downloadedN: 'La soo dejiyey: {n}',
  wifiTitle: 'Ku soo deji Wi-Fi oo keliya',
  wifiSub: 'Wuu istaagaa marka aad ku jirto xogta mobilka, wuuna sii socdaa marka aad Wi-Fi ku jirto',
  wifiWaiting: 'Wuxuu sugayaa Wi-Fi si uu u sii socdo',
  wifiConfirm: 'Waxaad ku jirtaa xogta mobilka, sidaas darteed soo dejintu waxay bilaabmaysaa marka aad Wi-Fi ku xiranto.',
  ringLabel: 'Suuradaha la soo dejiyey',
  offline: 'Waa la dhegeystaa internet la’aan, mana tirtirmaan iyagu.',
  active: 'Soo dejinta socota',
  byReciter: 'Akhriste kasta',
  emptyTitle: 'Weli akhris lama soo dejin',
  emptyBody: 'Suurad ka soo deji «Dhegeyso» boggeeda, ama Quraanka oo dhan bogga akhristayaasha, oo ku dhegeyso internet la’aan.',
  emptyMushaf: 'Soo deji Quraanka oo dhan',
  emptyPick: 'Dooro akhristaha',
}

const am: RecitersPremiumText = {
  now: 'የአሁኑ ቃሪእዎ',
  sample: 'ናሙና ያዳምጡ፦ አል-ፋቲሓ',
  sampleStop: 'ናሙናውን ያቁሙ',
  sampleOf: 'በ{name} ድምፅ የአል-ፋቲሓ ናሙና',
  downloadedN: 'የወረዱ፦ {n}',
  wifiTitle: 'በዋይ-ፋይ ብቻ ያውርዱ',
  wifiSub: 'በሞባይል ዳታ ላይ ይቆማል፤ ዋይ-ፋይ ላይ ሲሆኑ ይቀጥላል',
  wifiWaiting: 'ለመቀጠል ዋይ-ፋይን በመጠበቅ ላይ',
  wifiConfirm: 'በሞባይል ዳታ ላይ ነዎት፤ ስለዚህ ማውረዱ ዋይ-ፋይ ላይ ሲሆኑ ይጀምራል።',
  ringLabel: 'የወረዱ ሱራዎች',
  offline: 'ያለ ኢንተርኔት ይደመጣሉ፤ በራሳቸውም አይሰረዙም።',
  active: 'በሂደት ላይ ያለ ማውረድ',
  byReciter: 'በቃሪእ',
  emptyTitle: 'እስካሁን የወረደ ቂርኣት የለም',
  emptyBody: 'ሱራን በገጹ ካለው «ያዳምጡ»፣ ወይም ሙሉውን ቁርኣን ከቃሪኦች ገጽ ያውርዱ፤ ያለ ኢንተርኔትም ያዳምጡት።',
  emptyMushaf: 'ሙሉውን ቁርኣን ያውርዱ',
  emptyPick: 'ቃሪኡን ይምረጡ',
}

const yo: RecitersPremiumText = {
  now: 'Oluka rẹ lọwọlọwọ',
  sample: 'Tẹti si apẹẹrẹ: Al-Fatiha',
  sampleStop: 'Da apẹẹrẹ duro',
  sampleOf: 'Apẹẹrẹ Al-Fatiha ni ohun {name}',
  downloadedN: 'Ti a gba silẹ: {n}',
  wifiTitle: 'Gba silẹ lori Wi-Fi nikan',
  wifiSub: 'O duro lori data foonu, o si n tẹsiwaju nigba ti ẹ ba wa lori Wi-Fi',
  wifiWaiting: 'N duro de Wi-Fi lati tẹsiwaju',
  wifiConfirm: 'Ẹ n lo data foonu, nitori naa gbigba silẹ yoo bẹrẹ nigba ti ẹ ba wa lori Wi-Fi.',
  ringLabel: 'Awọn suura ti a gba silẹ',
  offline: 'A n gbọ wọn laisi asopọ, wọn ki i paarẹ funra wọn.',
  active: 'Gbigba silẹ ti n lọ lọwọ',
  byReciter: 'Gẹgẹ bi oluka',
  emptyTitle: 'Ko si kika ti a gba silẹ sibẹ',
  emptyBody: 'Ẹ gba suura kan silẹ lati "Tẹti si i" lori oju-iwe rẹ, tabi gbogbo Al-Kuraani lati oju-iwe awọn oluka, ki ẹ si gbọ ọ laisi asopọ.',
  emptyMushaf: 'Gba gbogbo Al-Kuraani silẹ',
  emptyPick: 'Yan oluka',
}

const tl: RecitersPremiumText = {
  now: 'Ang iyong mambibigkas ngayon',
  sample: 'Makinig ng halimbawa: Al-Fatiha',
  sampleStop: 'Itigil ang halimbawa',
  sampleOf: 'Halimbawa ng Al-Fatiha sa boses ni {name}',
  downloadedN: 'Na-download: {n}',
  wifiTitle: 'Mag-download sa Wi-Fi lamang',
  wifiSub: 'Humihinto sa mobile data, at nagpapatuloy kapag nasa Wi-Fi ka',
  wifiWaiting: 'Naghihintay ng Wi-Fi para magpatuloy',
  wifiConfirm: 'Nasa mobile data ka, kaya magsisimula ang download kapag nasa Wi-Fi ka na.',
  ringLabel: 'Mga kabanatang na-download',
  offline: 'Napapakinggan nang walang koneksiyon, at hindi kusang nabubura.',
  active: 'Kasalukuyang download',
  byReciter: 'Ayon sa mambibigkas',
  emptyTitle: 'Wala pang na-download na pagbigkas',
  emptyBody: "Mag-download ng kabanata mula sa \"Makinig\" sa pahina nito, o ng buong Qur'ān mula sa pahina ng mga mambibigkas, at pakinggan ito nang walang koneksiyon.",
  emptyMushaf: "I-download ang buong Qur'ān",
  emptyPick: 'Piliin ang mambibigkas',
}

const ta: RecitersPremiumText = {
  now: 'உங்கள் தற்போதைய காரி',
  sample: 'மாதிரி கேளுங்கள்: அல்-ஃபாத்திஹா',
  sampleStop: 'மாதிரியை நிறுத்து',
  sampleOf: '{name} குரலில் அல்-ஃபாத்திஹா மாதிரி',
  downloadedN: 'பதிவிறக்கியவை: {n}',
  wifiTitle: 'வைஃபையில் மட்டும் பதிவிறக்கு',
  wifiSub: 'கைபேசித் தரவில் நின்றுவிடும், வைஃபையில் இணைந்ததும் தொடரும்',
  wifiWaiting: 'தொடர வைஃபைக்காகக் காத்திருக்கிறது',
  wifiConfirm: 'நீங்கள் கைபேசித் தரவில் இருக்கிறீர்கள்; எனவே வைஃபையில் இணைந்ததும் பதிவிறக்கம் தொடங்கும்.',
  ringLabel: 'பதிவிறக்கிய அத்தியாயங்கள்',
  offline: 'இணைப்பு இல்லாமல் கேட்கலாம்; தாமாக நீக்கப்படாது.',
  active: 'நடைபெறும் பதிவிறக்கம்',
  byReciter: 'காரி வாரியாக',
  emptyTitle: 'இன்னும் எந்த ஓதுதலும் பதிவிறக்கப்படவில்லை',
  emptyBody: 'ஒரு அத்தியாயத்தை அதன் பக்கத்தில் உள்ள «கேளுங்கள்» பகுதியிலிருந்தோ, முழுக் குர்ஆனைக் காரிகள் பக்கத்திலிருந்தோ பதிவிறக்கி, இணைப்பு இல்லாமல் கேளுங்கள்.',
  emptyMushaf: 'முழுக் குர்ஆனையும் பதிவிறக்கு',
  emptyPick: 'காரியைத் தேர்ந்தெடு',
}

const ml: RecitersPremiumText = {
  now: 'നിങ്ങളുടെ ഇപ്പോഴത്തെ ഖാരിഅ്',
  sample: 'മാതൃക കേൾക്കുക: അൽ-ഫാതിഹ',
  sampleStop: 'മാതൃക നിർത്തുക',
  sampleOf: '{name} യുടെ ശബ്ദത്തിൽ അൽ-ഫാതിഹയുടെ മാതൃക',
  downloadedN: 'ഡൗൺലോഡ് ചെയ്തത്: {n}',
  wifiTitle: 'വൈ-ഫൈയിൽ മാത്രം ഡൗൺലോഡ്',
  wifiSub: 'മൊബൈൽ ഡാറ്റയിൽ നിൽക്കും, വൈ-ഫൈയിൽ എത്തുമ്പോൾ തുടരും',
  wifiWaiting: 'തുടരാൻ വൈ-ഫൈക്കായി കാത്തിരിക്കുന്നു',
  wifiConfirm: 'നിങ്ങൾ മൊബൈൽ ഡാറ്റയിലാണ്; അതിനാൽ വൈ-ഫൈയിൽ എത്തുമ്പോൾ ഡൗൺലോഡ് തുടങ്ങും.',
  ringLabel: 'ഡൗൺലോഡ് ചെയ്ത സൂറത്തുകൾ',
  offline: 'കണക്ഷനില്ലാതെ കേൾക്കാം, തനിയെ മായില്ല.',
  active: 'നടക്കുന്ന ഡൗൺലോഡ്',
  byReciter: 'ഖാരിഉകൾ അനുസരിച്ച്',
  emptyTitle: 'ഇതുവരെ ഒരു പാരായണവും ഡൗൺലോഡ് ചെയ്തിട്ടില്ല',
  emptyBody: 'ഒരു സൂറത്ത് അതിന്റെ പേജിലെ «കേൾക്കുക»യിൽ നിന്നോ, ഖുർആൻ മുഴുവൻ ഖാരിഉകളുടെ പേജിൽ നിന്നോ ഡൗൺലോഡ് ചെയ്ത്, കണക്ഷനില്ലാതെ കേൾക്കുക.',
  emptyMushaf: 'ഖുർആൻ മുഴുവൻ ഡൗൺലോഡ് ചെയ്യുക',
  emptyPick: 'ഖാരിഅ് തിരഞ്ഞെടുക്കുക',
}

const ku: RecitersPremiumText = {
  now: 'قورئانخوێنی ئێستات',
  sample: 'نموونە ببیستە: فاتیحە',
  sampleStop: 'نموونەکە ڕابگرە',
  sampleOf: 'نموونەی فاتیحە بە دەنگی {name}',
  downloadedN: 'دابەزێنراو: {n}',
  wifiTitle: 'تەنها بە وای فای دابەزێنە',
  wifiSub: 'لەسەر داتای مۆبایل ڕادەوەستێت، و کاتێک لەسەر وای فای بیت بەردەوام دەبێت',
  wifiWaiting: 'چاوەڕێی وای فایە بۆ بەردەوامبوون',
  wifiConfirm: 'ئێوە لەسەر داتای مۆبایلن، بۆیە دابەزاندن کاتێک دەست پێدەکات کە بە وای فای پەیوەست بن.',
  ringLabel: 'سورەتە دابەزێنراوەکان',
  offline: 'بێ هێڵ دەبیسترێن، و خۆیان ناسڕێنەوە.',
  active: 'دابەزاندنی ئێستا',
  byReciter: 'بەپێی قورئانخوێن',
  emptyTitle: 'هێشتا هیچ خوێندنەوەیەک دانەبەزێنراوە',
  emptyBody: 'سورەتێک لە «گوێگرتن»ی لاپەڕەکەی دابەزێنن، یان هەموو قورئان لە لاپەڕەی قورئانخوێنانەوە، و بێ هێڵ گوێی لێ بگرن.',
  emptyMushaf: 'هەموو قورئان دابەزێنە',
  emptyPick: 'قورئانخوێن هەڵبژێرە',
}

const th: RecitersPremiumText = {
  now: 'ผู้อ่านของคุณตอนนี้',
  sample: 'ฟังตัวอย่าง: อัลฟาติหะฮ์',
  sampleStop: 'หยุดตัวอย่าง',
  sampleOf: 'ตัวอย่างอัลฟาติหะฮ์ด้วยเสียงของ {name}',
  downloadedN: 'ดาวน์โหลดแล้ว: {n}',
  wifiTitle: 'ดาวน์โหลดผ่าน Wi-Fi เท่านั้น',
  wifiSub: 'หยุดเมื่อใช้อินเทอร์เน็ตมือถือ และดำเนินต่อเมื่อคุณเชื่อมต่อ Wi-Fi',
  wifiWaiting: 'กำลังรอ Wi-Fi เพื่อดำเนินต่อ',
  wifiConfirm: 'คุณใช้อินเทอร์เน็ตมือถืออยู่ การดาวน์โหลดจะเริ่มเมื่อคุณเชื่อมต่อ Wi-Fi',
  ringLabel: 'สูเราะฮ์ที่ดาวน์โหลดแล้ว',
  offline: 'ฟังได้โดยไม่ต้องเชื่อมต่อ และไม่ถูกลบเอง',
  active: 'การดาวน์โหลดที่กำลังดำเนินอยู่',
  byReciter: 'ตามผู้อ่าน',
  emptyTitle: 'ยังไม่มีการอ่านที่ดาวน์โหลด',
  emptyBody: 'ดาวน์โหลดสูเราะฮ์ได้จาก "ฟัง" ในหน้าของสูเราะฮ์ หรืออัลกุรอานทั้งเล่มจากหน้าผู้อ่าน แล้วฟังได้โดยไม่ต้องเชื่อมต่อ',
  emptyMushaf: 'ดาวน์โหลดอัลกุรอานทั้งเล่ม',
  emptyPick: 'เลือกผู้อ่าน',
}

const vi: RecitersPremiumText = {
  now: 'Qari hiện tại của bạn',
  sample: 'Nghe thử: Al-Fatihah',
  sampleStop: 'Dừng nghe thử',
  sampleOf: 'Nghe thử Al-Fatihah bằng giọng {name}',
  downloadedN: 'Đã tải: {n}',
  wifiTitle: 'Chỉ tải qua Wi-Fi',
  wifiSub: 'Tạm dừng khi dùng dữ liệu di động và tiếp tục khi bạn có Wi-Fi',
  wifiWaiting: 'Đang chờ Wi-Fi để tiếp tục',
  wifiConfirm: 'Bạn đang dùng dữ liệu di động, nên bản tải sẽ bắt đầu khi bạn có Wi-Fi.',
  ringLabel: 'Surah đã tải',
  offline: 'Nghe được khi không có kết nối, và không tự bị xóa.',
  active: 'Đang tải xuống',
  byReciter: 'Theo Qari',
  emptyTitle: 'Chưa có bài đọc tụng nào được tải',
  emptyBody: "Hãy tải một Surah từ \"Nghe\" trên trang của Surah đó, hoặc toàn bộ Kinh Qur'an từ trang các Qari, và nghe khi không có kết nối.",
  emptyMushaf: "Tải toàn bộ Kinh Qur'an",
  emptyPick: 'Chọn Qari',
}

const ja: RecitersPremiumText = {
  now: '現在の読誦者',
  sample: '試聴：開端章（アル・ファーティハ）',
  sampleStop: '試聴を止める',
  sampleOf: '{name} による開端章の試聴',
  downloadedN: 'ダウンロード済み：{n}',
  wifiTitle: 'Wi-Fi のときだけダウンロード',
  wifiSub: 'モバイルデータ通信では一時停止し、Wi-Fi につながると再開します',
  wifiWaiting: 'Wi-Fi を待って再開します',
  wifiConfirm: 'モバイルデータ通信を使用中のため、Wi-Fi につながるとダウンロードが始まります。',
  ringLabel: 'ダウンロード済みのスーラ',
  offline: '接続なしで聴くことができ、勝手に削除されることはありません。',
  active: 'ダウンロード中',
  byReciter: '読誦者ごと',
  emptyTitle: 'まだダウンロードした読誦はありません',
  emptyBody: 'スーラのページの「聴く」からスーラを、読誦者のページからクルアーン全体をダウンロードすると、接続なしで聴けます。',
  emptyMushaf: 'クルアーン全体をダウンロード',
  emptyPick: '読誦者を選ぶ',
}

const pt: RecitersPremiumText = {
  now: 'Seu recitador agora',
  sample: 'Ouvir uma amostra: Al-Fatiha',
  sampleStop: 'Parar a amostra',
  sampleOf: 'Amostra de Al-Fatiha na voz de {name}',
  downloadedN: 'Baixadas: {n}',
  wifiTitle: 'Baixar só no Wi-Fi',
  wifiSub: 'Pausa nos dados móveis e continua quando você está no Wi-Fi',
  wifiWaiting: 'Aguardando o Wi-Fi para continuar',
  wifiConfirm: 'Você está usando dados móveis, então o download começará quando estiver no Wi-Fi.',
  ringLabel: 'Suratas baixadas',
  offline: 'São ouvidas sem conexão e nunca são apagadas sozinhas.',
  active: 'Download em andamento',
  byReciter: 'Por recitador',
  emptyTitle: 'Nenhuma recitação baixada ainda',
  emptyBody: 'Baixe uma surata em "Ouvir" na página dela, ou o Alcorão inteiro na página dos recitadores, e ouça sem conexão.',
  emptyMushaf: 'Baixar o Alcorão inteiro',
  emptyPick: 'Escolher o recitador',
}

const it: RecitersPremiumText = {
  now: 'Il tuo recitatore ora',
  sample: 'Ascolta un esempio: Al-Fatiha',
  sampleStop: 'Ferma l’esempio',
  sampleOf: 'Esempio di Al-Fatiha con la voce di {name}',
  downloadedN: 'Scaricate: {n}',
  wifiTitle: 'Scarica solo con Wi-Fi',
  wifiSub: 'Si ferma con i dati mobili e riprende quando sei in Wi-Fi',
  wifiWaiting: 'In attesa del Wi-Fi per riprendere',
  wifiConfirm: 'Stai usando i dati mobili, quindi il download inizierà quando sarai in Wi-Fi.',
  ringLabel: 'Sure scaricate',
  offline: 'Si ascoltano senza connessione e non si cancellano mai da sole.',
  active: 'Download in corso',
  byReciter: 'Per recitatore',
  emptyTitle: 'Ancora nessuna recitazione scaricata',
  emptyBody: 'Scarica una sura da "Ascolta" nella sua pagina, o l’intero Corano dalla pagina dei recitatori, e ascoltala senza connessione.',
  emptyMushaf: 'Scarica l’intero Corano',
  emptyPick: 'Scegli il recitatore',
}

const az: RecitersPremiumText = {
  now: 'İndiki qariniz',
  sample: 'Nümunəyə qulaq as: Fatihə',
  sampleStop: 'Nümunəni dayandır',
  sampleOf: '{name} səsi ilə Fatihə nümunəsi',
  downloadedN: 'Yüklənib: {n}',
  wifiTitle: 'Yalnız Wi-Fi ilə yüklə',
  wifiSub: 'Mobil internetdə dayanır, Wi-Fi-a qoşulanda davam edir',
  wifiWaiting: 'Davam etmək üçün Wi-Fi gözlənilir',
  wifiConfirm: 'Mobil internetdəsiniz, ona görə yükləmə Wi-Fi-a qoşulanda başlayacaq.',
  ringLabel: 'Yüklənmiş surələr',
  offline: 'İnternetsiz dinlənilir və özbaşına silinmir.',
  active: 'Gedən yükləmə',
  byReciter: 'Qarilərə görə',
  emptyTitle: 'Hələ heç bir tilavət yüklənməyib',
  emptyBody: 'Surəni onun səhifəsindəki "Dinlə" bölməsindən, bütün Quranı isə qarilər səhifəsindən yükləyin və internetsiz dinləyin.',
  emptyMushaf: 'Bütün Quranı yüklə',
  emptyPick: 'Qarini seç',
}

/** Every language of the app (shared/langs.ts LANG_REGISTRY), its own words. */
export const RECITERS_PREMIUM_TEXT: Record<Lang, RecitersPremiumText> = {
  ar,
  en,
  ur,
  id,
  ms,
  tr,
  fr,
  es,
  bn,
  hi,
  fa,
  ru,
  zh,
  sw,
  ha,
  de,
  ps,
  uz,
  bs,
  so,
  am,
  yo,
  tl,
  ta,
  ml,
  ku,
  th,
  vi,
  ja,
  pt,
  it,
  az,
}

/** A string with its {placeholders} filled. */
export const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m)
/** «المجموع» from the downloads' own t.total («المجموع: {size}», "Total: {size}", «合计：{size}»): the words around the
 *  size without the colon, so the total's label is the page's word in every language and the size is drawn large. */
export const totalLabel = (total: string) => total.replace('{size}', '').replace(/[:：፦\s]+$/u, '').replace(/^[:：፦\s]+/u, '').trim()
