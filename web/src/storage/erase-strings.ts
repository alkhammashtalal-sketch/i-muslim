// The words of «احذف نشاطي» (add-on 0072-add174 §1, idea #12; EraseSettings.tsx, erase.ts) in the app's settings: the
// confirmation names what is erased and that it cannot be recovered, and the language and city as a separate choice.
// The Arabic as written here; English reviewed like the rest; the other eight beside them and the later languages in
// their packs (web/src/i18n/packs/<code>.json) are our machine translation (method 2), marked «ترجمة آلية» like every
// interface string. Calm and short, no exclamation, no blame (CLAUDE.md §11). «يومك» as the screen calls it in each
// language (TODAY.todayTitle). No sacred text here.
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'

export type EraseText = {
  /** The section's heading. */
  title: string
  /** Under the heading. */
  hint: string
  /** The row that opens the confirmation. */
  button: string
  /** The confirmation's first line, over the list. */
  confirmTitle: string
  /** What is erased (the person's activity, decision 104), by what the person sees (erase.ts says it by key). */
  items: string[]
  /** When iCloud's copy is on (the iPhone signed in to iCloud). */
  icloud: string
  /** The separate choice, off. */
  withLangPlace: string
  /** While that choice is off. */
  keptLangPlace: string
  keptDownloads: string
  /** The settings and the alert choices stay (decision 104). */
  keptSettings: string
  noUndo: string
  confirmYes: string
  cancel: string
  failed: string
  /** When this launch could not load the app's storage (the button is off until the next launch). */
  later: string
}

const ERASE_TEXT_BASE: Record<BaseLang, EraseText> = {
  ar: {
    title: "احذف نشاطي",
    hint: "يمسح ما حفظه التطبيق من نشاطك على هذا الجهاز.",
    button: "احذف نشاطي",
    confirmTitle: "يُمسح من هذا الجهاز:",
    items: [
      "العلامات والملاحظات وآخر موضع قراءة",
      "الورد والختمة وخطة الحفظ ومراجعتها",
      "التقدم في الدروس، والأهداف، والصلوات المعلَّمة، وعدّ المسبحة والأذكار، وأيام القضاء",
      "ترتيب «يومك» وحالك اليوم، وأسئلتك التي تنتظر جوابها",
    ],
    icloud: "ومن نسختك في آي كلاود، فقد يُمسح من أجهزتك الأخرى التي تستعملها، وقد يرجع فيها القرّاء المفضلون وتذكير الورد وخيارات المسبحة إلى ما كانت عليه أول التثبيت.",
    withLangPlace: "وامسح اللغة والمدينة أيضًا",
    keptLangPlace: "وتبقى اللغة والمدينة ما لم تخترهما.",
    keptDownloads: "ويبقى ما نزّلته من تلاوات ومصاحف.",
    keptSettings: "وتبقى إعداداتك وتنبيهاتك على هذا الجهاز كما هي.",
    noUndo: "ولا يمكن استرجاع ما يُمسح، إلا من نسخة احتياطية حفظتها قبل ذلك.",
    confirmYes: "امسح",
    cancel: "إلغاء",
    failed: "تعذّر إكمال المسح الآن، فحاول مرة أخرى.",
    later: "تعذّر تحميل بياناتك في هذا التشغيل، فالمسح متاح حين تفتح التطبيق مرة أخرى.",
  },
  en: {
    title: "Delete my activity",
    hint: "Erases what the app has kept of your activity on this device.",
    button: "Delete my activity",
    confirmTitle: "This will be erased from this device:",
    items: [
      "Bookmarks, notes and your last reading place",
      "Your daily portion, khatma, memorisation plan and its reviews",
      "Your progress in the lessons, goals, prayers marked, tasbih and adhkar counts, and fasts to make up",
      "The arrangement of «Your day», your state today, and your questions waiting for an answer",
    ],
    icloud: "And from your copy in iCloud, so it may also be erased from your other devices that use it, and there your favourite reciters, the portion reminder and the tasbih counter’s options may go back to how they were when installed.",
    withLangPlace: "Also erase the language and city",
    keptLangPlace: "The language and city stay unless you choose them.",
    keptDownloads: "Downloaded recitations and Mushaf prints stay.",
    keptSettings: "Your settings and alerts stay on this device as they are.",
    noUndo: "What is erased cannot be recovered, except from a backup you saved before.",
    confirmYes: "Erase",
    cancel: "Cancel",
    failed: "The erase could not be completed now. Please try again.",
    later: "Your data could not be loaded in this launch, so erasing is available when you open the app again.",
  },
  ur: {
    title: "میری سرگرمی حذف کریں",
    hint: "ایپ نے اس آلے پر آپ کی سرگرمی میں سے جو محفوظ کیا ہے اسے مٹا دیتا ہے۔",
    button: "میری سرگرمی حذف کریں",
    confirmTitle: "اس آلے سے یہ مٹ جائے گا:",
    items: [
      "نشانات، نوٹس اور پڑھنے کی آخری جگہ",
      "روزانہ ورد، ختم، حفظ کا منصوبہ اور اس کی دہرائی",
      "اسباق میں پیش رفت، اہداف، نشان زدہ نمازیں، تسبیح اور اذکار کی گنتی، اور قضا روزے",
      "«آپ کا دن» کی ترتیب، آج آپ کی حالت، اور آپ کے وہ سوالات جو جواب کے منتظر ہیں",
    ],
    icloud: "اور آپ کی آئی کلاؤڈ کاپی سے بھی، اس لیے یہ آپ کے دوسرے آلات سے بھی مٹ سکتا ہے جو اسے استعمال کرتے ہیں، اور وہاں پسندیدہ قاری، ورد کی یاد دہانی اور تسبیح کے اختیارات انسٹال کے وقت والی حالت پر واپس جا سکتے ہیں۔",
    withLangPlace: "زبان اور شہر بھی مٹا دیں",
    keptLangPlace: "زبان اور شہر باقی رہیں گے جب تک آپ انہیں منتخب نہ کریں۔",
    keptDownloads: "ڈاؤن لوڈ کی گئی تلاوتیں اور مصاحف باقی رہیں گے۔",
    keptSettings: "آپ کی ترتیبات اور اطلاعات اس آلے پر جیسی ہیں ویسی رہیں گی۔",
    noUndo: "جو مٹ جائے وہ واپس نہیں آ سکتا، سوائے اس بیک اپ کے جو آپ نے پہلے محفوظ کیا ہو۔",
    confirmYes: "مٹا دیں",
    cancel: "منسوخ",
    failed: "ابھی مٹانا مکمل نہیں ہو سکا۔ براہ کرم دوبارہ کوشش کریں۔",
    later: "اس بار آپ کا ڈیٹا لوڈ نہیں ہو سکا، اس لیے مٹانا اگلی بار ایپ کھولنے پر دستیاب ہوگا۔",
  },
  id: {
    title: "Hapus aktivitas saya",
    hint: "Menghapus aktivitas Anda yang disimpan aplikasi di perangkat ini.",
    button: "Hapus aktivitas saya",
    confirmTitle: "Yang akan dihapus dari perangkat ini:",
    items: [
      "Penanda, catatan, dan tempat baca terakhir",
      "Wirid harian, khatam, rencana hafalan dan murajaahnya",
      "Kemajuan dalam pelajaran, target, salat yang ditandai, hitungan tasbih dan zikir, dan puasa yang harus diqada",
      "Susunan «Hari Anda», keadaan Anda hari ini, dan pertanyaan Anda yang menunggu jawaban",
    ],
    icloud: "Juga dari salinan Anda di iCloud, jadi mungkin terhapus juga dari perangkat Anda yang lain yang memakainya, dan di sana qari favorit, pengingat wirid, dan pilihan tasbih bisa kembali seperti saat dipasang.",
    withLangPlace: "Hapus juga bahasa dan kota",
    keptLangPlace: "Bahasa dan kota tetap ada kecuali Anda memilihnya.",
    keptDownloads: "Tilawah dan mushaf yang diunduh tetap ada.",
    keptSettings: "Pengaturan dan pemberitahuan Anda di perangkat ini tetap seperti semula.",
    noUndo: "Yang terhapus tidak dapat dikembalikan, kecuali dari cadangan yang Anda simpan sebelumnya.",
    confirmYes: "Hapus",
    cancel: "Batal",
    failed: "Penghapusan belum dapat diselesaikan sekarang. Silakan coba lagi.",
    later: "Data Anda tidak dapat dimuat kali ini, jadi penghapusan tersedia saat Anda membuka aplikasi lagi.",
  },
  ms: {
    title: "Padam aktiviti saya",
    hint: "Memadam aktiviti anda yang disimpan oleh aplikasi pada peranti ini.",
    button: "Padam aktiviti saya",
    confirmTitle: "Yang akan dipadam daripada peranti ini:",
    items: [
      "Penanda, nota dan tempat bacaan terakhir",
      "Wirid harian, khatam, pelan hafazan dan ulang kajinya",
      "Kemajuan dalam pelajaran, matlamat, solat yang ditanda, kiraan tasbih dan zikir, dan puasa qada",
      "Susunan «Hari anda», keadaan anda hari ini, dan soalan anda yang menunggu jawapan",
    ],
    icloud: "Juga daripada salinan anda dalam iCloud, jadi ia mungkin turut dipadam daripada peranti anda yang lain yang menggunakannya, dan di sana qari kegemaran, peringatan wirid dan pilihan tasbih mungkin kembali seperti semasa dipasang.",
    withLangPlace: "Padam juga bahasa dan bandar",
    keptLangPlace: "Bahasa dan bandar kekal melainkan anda memilihnya.",
    keptDownloads: "Bacaan dan mushaf yang dimuat turun kekal.",
    keptSettings: "Tetapan dan pemberitahuan anda pada peranti ini kekal seperti sedia ada.",
    noUndo: "Yang dipadam tidak boleh dipulihkan, kecuali daripada sandaran yang anda simpan sebelum ini.",
    confirmYes: "Padam",
    cancel: "Batal",
    failed: "Pemadaman tidak dapat diselesaikan sekarang. Sila cuba lagi.",
    later: "Data anda tidak dapat dimuatkan kali ini, jadi pemadaman tersedia apabila anda membuka aplikasi semula.",
  },
  tr: {
    title: "Etkinliğimi sil",
    hint: "Uygulamanın bu cihazda sakladığı etkinliğinizi siler.",
    button: "Etkinliğimi sil",
    confirmTitle: "Bu cihazdan silinecekler:",
    items: [
      "Yer imleri, notlar ve son okuma yeri",
      "Günlük vird, hatim, hafızlık planı ve tekrarları",
      "Derslerdeki ilerleme, hedefler, işaretlenen namazlar, tesbih ve zikir sayıları ve kaza oruçları",
      "«Gününüz» düzeni, bugünkü durumunuz ve cevap bekleyen sorularınız",
    ],
    icloud: "iCloud’daki kopyanızdan da silinir; bu yüzden onu kullanan diğer cihazlarınızdan da silinebilir ve oralarda favori kârileriniz, vird hatırlatması ve tesbih seçenekleri kurulumdaki hâline dönebilir.",
    withLangPlace: "Dili ve şehri de sil",
    keptLangPlace: "Siz seçmedikçe dil ve şehir kalır.",
    keptDownloads: "İndirilen tilavetler ve mushaflar kalır.",
    keptSettings: "Ayarlarınız ve bildirimleriniz bu cihazda olduğu gibi kalır.",
    noUndo: "Silinen geri getirilemez; ancak daha önce kaydettiğiniz bir yedekten geri yüklenebilir.",
    confirmYes: "Sil",
    cancel: "Vazgeç",
    failed: "Silme işlemi şu an tamamlanamadı. Lütfen tekrar deneyin.",
    later: "Verileriniz bu açılışta yüklenemedi; silme, uygulamayı yeniden açtığınızda kullanılabilir.",
  },
  fr: {
    title: "Supprimer mon activité",
    hint: "Efface ce que l’application a gardé de votre activité sur cet appareil.",
    button: "Supprimer mon activité",
    confirmTitle: "Sera effacé de cet appareil :",
    items: [
      "Les signets, les notes et votre dernier endroit de lecture",
      "Votre portion quotidienne, la khatma, le plan de mémorisation et ses révisions",
      "Votre progression dans les leçons, les objectifs, les prières cochées, les comptes du tasbih et des adhkar, et les jours de jeûne à rattraper",
      "L’ordre de «Votre journée», votre état aujourd’hui et vos questions en attente de réponse",
    ],
    icloud: "Et de votre copie dans iCloud, donc cela peut aussi être effacé de vos autres appareils qui l’utilisent, et là, vos récitateurs favoris, le rappel de la portion et les options du compteur de tasbih peuvent revenir à leur état d’installation.",
    withLangPlace: "Effacer aussi la langue et la ville",
    keptLangPlace: "La langue et la ville restent, sauf si vous les choisissez.",
    keptDownloads: "Les récitations et les mushafs téléchargés restent.",
    keptSettings: "Vos réglages et vos alertes restent tels quels sur cet appareil.",
    noUndo: "Ce qui est effacé ne peut pas être récupéré, sauf depuis une sauvegarde faite auparavant.",
    confirmYes: "Effacer",
    cancel: "Annuler",
    failed: "L’effacement n’a pas pu être terminé maintenant. Veuillez réessayer.",
    later: "Vos données n’ont pas pu être chargées à ce lancement ; l’effacement sera possible à la prochaine ouverture de l’application.",
  },
  es: {
    title: "Borrar mi actividad",
    hint: "Borra lo que la aplicación ha guardado de tu actividad en este dispositivo.",
    button: "Borrar mi actividad",
    confirmTitle: "Se borrará de este dispositivo:",
    items: [
      "Los marcadores, las notas y tu último lugar de lectura",
      "Tu porción diaria, la jatma, el plan de memorización y sus repasos",
      "Tu progreso en las lecciones, las metas, las oraciones marcadas, las cuentas del tasbih y los adhkar, y los días de ayuno por recuperar",
      "El orden de «Tu día», tu estado de hoy y tus preguntas que esperan respuesta",
    ],
    icloud: "Y de tu copia en iCloud, así que también puede borrarse de tus otros dispositivos que la usan, y en ellos tus recitadores favoritos, el recordatorio de la porción y las opciones del contador de tasbih pueden volver a como estaban al instalar.",
    withLangPlace: "Borrar también el idioma y la ciudad",
    keptLangPlace: "El idioma y la ciudad se quedan, salvo que los elijas.",
    keptDownloads: "Las recitaciones y los mushafs descargados se quedan.",
    keptSettings: "Tus ajustes y avisos se quedan como están en este dispositivo.",
    noUndo: "Lo que se borra no se puede recuperar, salvo desde una copia de seguridad que hayas guardado antes.",
    confirmYes: "Borrar",
    cancel: "Cancelar",
    failed: "No se pudo completar el borrado ahora. Inténtalo de nuevo.",
    later: "Tus datos no se pudieron cargar en este inicio, así que el borrado estará disponible cuando vuelvas a abrir la aplicación.",
  },
  bn: {
    title: "আমার কার্যকলাপ মুছুন",
    hint: "এই ডিভাইসে অ্যাপ আপনার কার্যকলাপের যা রেখেছে তা মুছে দেয়।",
    button: "আমার কার্যকলাপ মুছুন",
    confirmTitle: "এই ডিভাইস থেকে মুছে যাবে:",
    items: [
      "বুকমার্ক, নোট ও শেষ পড়ার জায়গা",
      "দৈনিক অংশ, খতম, হিফজের পরিকল্পনা ও তার পুনরাবৃত্তি",
      "পাঠে অগ্রগতি, লক্ষ্য, চিহ্নিত নামাজ, তাসবিহ ও যিকিরের গণনা, ও কাজা রোজা",
      "«আপনার দিন»-এর বিন্যাস, আজ আপনার অবস্থা, এবং উত্তরের অপেক্ষায় থাকা আপনার প্রশ্ন",
    ],
    icloud: "আর আপনার আইক্লাউড কপি থেকেও, তাই যে অন্য ডিভাইসগুলো এটি ব্যবহার করে সেগুলো থেকেও মুছে যেতে পারে, এবং সেখানে প্রিয় কারি, ওয়ির্দের অনুস্মারক ও তাসবীহ গণকের বিকল্পগুলো ইনস্টলের সময়ের অবস্থায় ফিরে যেতে পারে।",
    withLangPlace: "ভাষা ও শহরও মুছুন",
    keptLangPlace: "আপনি বেছে না নিলে ভাষা ও শহর থেকে যাবে।",
    keptDownloads: "ডাউনলোড করা তিলাওয়াত ও মুসহাফ থেকে যাবে।",
    keptSettings: "আপনার সেটিংস ও বিজ্ঞপ্তি এই ডিভাইসে যেমন আছে তেমনই থাকবে।",
    noUndo: "যা মুছে যায় তা ফেরত আনা যায় না, তবে আগে সংরক্ষণ করা ব্যাকআপ থেকে আনা যায়।",
    confirmYes: "মুছুন",
    cancel: "বাতিল",
    failed: "এখন মোছা সম্পূর্ণ করা গেল না। আবার চেষ্টা করুন।",
    later: "এবার আপনার ডেটা লোড করা যায়নি, তাই আবার অ্যাপ খুললে মোছা যাবে।",
  },
  hi: {
    title: "मेरी गतिविधि मिटाएँ",
    hint: "इस डिवाइस पर ऐप ने आपकी गतिविधि में से जो रखा है, उसे मिटा देता है।",
    button: "मेरी गतिविधि मिटाएँ",
    confirmTitle: "इस डिवाइस से यह मिट जाएगा:",
    items: [
      "बुकमार्क, नोट्स और पढ़ने की आख़िरी जगह",
      "रोज़ का विर्द, ख़त्म, हिफ़्ज़ की योजना और उसका दोहराव",
      "पाठों में प्रगति, लक्ष्य, चिह्नित नमाज़ें, तस्बीह और अज़कार की गिनती, और क़ज़ा रोज़े",
      "«आपका दिन» की व्यवस्था, आज आपकी स्थिति, और जवाब का इंतज़ार कर रहे आपके सवाल",
    ],
    icloud: "और आपकी आईक्लाउड कॉपी से भी, इसलिए यह आपके उन दूसरे डिवाइसों से भी मिट सकता है जो इसे इस्तेमाल करते हैं, और वहाँ पसंदीदा क़ारी, विर्द की याद और तस्बीह गिनती के विकल्प इंस्टॉल के समय जैसे हो सकते हैं।",
    withLangPlace: "भाषा और शहर भी मिटाएँ",
    keptLangPlace: "जब तक आप इन्हें न चुनें, भाषा और शहर बने रहेंगे।",
    keptDownloads: "डाउनलोड की गई तिलावतें और मुसहफ़ बने रहेंगे।",
    keptSettings: "आपकी सेटिंग्स और सूचनाएँ इस डिवाइस पर जैसी हैं वैसी ही रहेंगी।",
    noUndo: "जो मिट जाता है वह वापस नहीं आ सकता, सिवाय उस बैकअप के जो आपने पहले सहेजा हो।",
    confirmYes: "मिटाएँ",
    cancel: "रद्द करें",
    failed: "अभी मिटाना पूरा नहीं हो सका। कृपया फिर से कोशिश करें।",
    later: "इस बार आपका डेटा लोड नहीं हो सका, इसलिए ऐप दोबारा खोलने पर मिटाना उपलब्ध होगा।",
  },
}

export const ERASE_TEXT = withPacks<EraseText>('web/src/storage/erase-strings.ts#ERASE_TEXT', ERASE_TEXT_BASE)

/** Sentences of one paragraph as the language joins them: with a space, but none in Chinese and Japanese, whose full
 *  stop «。» needs none. */
export const joinSentences = (lang: string, parts: readonly string[]) => parts.join(lang === 'zh' || lang === 'ja' ? '' : ' ')
