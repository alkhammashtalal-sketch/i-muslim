// The words of «قصة وفائدة» (add-on 0072-add246 §4, story-notif.ts): its group in «التنبيهات», and the notification's
// title and fixed question templates. Arabic and English are written here; the other languages are translated later
// from relay/w1/0072-review-queue/add246-notif-strings.json (add-on 0072-add237 §3) and added to STORY_TEXT_MORE. Until
// a language has its own, it reads the English (never the Arabic in a non-Arabic interface). Calm and short: no alarm,
// no exclamation, no word of advertising (CLAUDE.md §11; add-on 0072-add246 §4.6).
import type { Lang } from '../../../shared/api'
import type { BaseLang } from '../../../shared/langs'
import { withPacks } from '../i18n/pack-core'

export type StoryNotifText = {
  /** The group's title and its switch. */
  section: string
  /** Under the switch. */
  hint: string
  /** The time's label. */
  time: string
  /** «كم مرة», and its three choices (once a day or less). */
  every: string
  daily: string
  every2: string
  weekly: string
  /** The types' label, and each type (also the notification's title). */
  types: string
  asbab: string
  qudsi: string
  name: string
  salaf: string
  /** The quiet rules, under the choices ({from} and {to}: 11 pm and 6 am in the interface's own form). */
  quiet: string
  /** A time picked inside the quiet hours. */
  timeQuiet: string
  /** Every type switched off. */
  noneType: string
  /** The fixed question of «سبب النزول»: {sura} the sura's name (or its number), {s} its number, {a} the ayah's. */
  asbabQ: string
  /** The fixed question of the Name of the day: {name} the name (its reading in the reader's script outside Arabic). */
  nameQ: string
}

export const STORY_TEXT_AR: StoryNotifText = {
  section: 'قصة وفائدة',
  hint: 'تنبيه هادئ اختياري بنص من مصادر التطبيق، يفتح النص كاملًا بمصدره، ويعمل بلا إنترنت.',
  time: 'الوقت',
  every: 'كم مرة',
  daily: 'كل يوم',
  every2: 'كل يومين',
  weekly: 'كل أسبوع',
  types: 'الأنواع',
  asbab: 'سبب النزول',
  qudsi: 'الحديث القدسي لليوم',
  name: 'اسم الله لليوم',
  salaf: 'من أقوال السلف',
  quiet: 'لا يأتي في وقت صلاة، ولا بين {from} و{to}، ولا أكثر مما اخترت.',
  timeQuiet: 'اختر وقتًا بين {to} و{from}.',
  noneType: 'اختر نوعًا واحدًا على الأقل.',
  asbabQ: 'ما سبب نزول الآية {a} من سورة {sura}؟',
  nameQ: 'ما معنى اسم الله «{name}»؟',
}

export const STORY_TEXT_EN: StoryNotifText = {
  section: 'A story and a benefit',
  hint: 'An optional quiet notification with a text from the app’s sources. It opens the full text with its source, and works offline.',
  time: 'Time',
  every: 'How often',
  daily: 'Every day',
  every2: 'Every two days',
  weekly: 'Once a week',
  types: 'Types',
  asbab: 'Occasion of revelation',
  qudsi: 'Qudsi hadith of the day',
  name: 'The Name of Allah for today',
  salaf: 'Sayings of the Salaf',
  quiet: 'Never at a prayer time, never between {from} and {to}, and never more often than you chose.',
  timeQuiet: 'Choose a time between {to} and {from}.',
  noneType: 'Choose at least one type.',
  asbabQ: 'What was the occasion for the revelation of Quran {s}:{a}?',
  nameQ: 'What does the Name of Allah “{name}” mean?',
}

// The eight beside them hold their own text (add-on 0072-add246 §4; Haiku translation, Sonnet review add237 §3:
// relay/w1/0072-review-queue/add246-notif-strings-reviewed.json), the 22 later languages theirs in web/src/i18n/packs/,
// ko and om lg ln rn ak ff theirs in their interface packs (web/src/anylang/ready-ui/ko.json,
// scripts/anylang/ui-human-1.3.1/<code>.json). The nine world languages whose whole interface is still English read the
// English. Through `withPacks`, so scripts/i18n/complete.ts holds every built language to a full table.
const STORY_TEXT_UR: StoryNotifText = {
  section: 'قصہ اور فائدہ',
  hint: 'اختیاری پرسکون اطلاع، جس میں ایپ کے ماخذ کا متن ہوگا۔ یہ مکمل متن اپنے ماخذ کے ساتھ کھولتی ہے، اور انٹرنیٹ کے بغیر کام کرتی ہے۔',
  time: 'وقت',
  every: 'کتنی بار',
  daily: 'ہر روز',
  every2: 'ہر دو دن',
  weekly: 'ہفتے میں ایک بار',
  types: 'اقسام',
  asbab: 'شانِ نزول',
  qudsi: 'آج کی حدیثِ قدسی',
  name: 'اللہ کا آج کا نام',
  salaf: 'سلف کے اقوال',
  quiet: 'کبھی نماز کے وقت نہیں، کبھی {from} اور {to} کے درمیان نہیں، اور جتنا آپ نے چنا ہے اس سے زیادہ نہیں۔',
  timeQuiet: '{to} اور {from} کے درمیان کوئی وقت چنیں۔',
  noneType: 'کم از کم ایک قسم چنیں۔',
  asbabQ: 'قرآن کی آیت {s}:{a} کے نزول کا سبب کیا تھا؟',
  nameQ: 'اللہ کے نام «{name}» کا کیا مطلب ہے؟',
}

const STORY_TEXT_ID: StoryNotifText = {
  section: 'Kisah dan faedah',
  hint: 'Pemberitahuan tenang opsional dengan teks dari sumber aplikasi. Membuka teks lengkap beserta sumbernya, dan berfungsi tanpa internet.',
  time: 'Waktu',
  every: 'Seberapa sering',
  daily: 'Setiap hari',
  every2: 'Setiap dua hari',
  weekly: 'Seminggu sekali',
  types: 'Jenis',
  asbab: 'Sebab penurunan ayat',
  qudsi: 'Hadis qudsi hari ini',
  name: 'Nama Allah hari ini',
  salaf: 'Ucapan salaf',
  quiet: 'Tidak pernah pada waktu salat, tidak antara {from} dan {to}, dan tidak lebih sering dari yang Anda pilih.',
  timeQuiet: 'Pilih waktu antara {to} dan {from}.',
  noneType: 'Pilih minimal satu jenis.',
  asbabQ: 'Apa sebab turunnya ayat Quran {s}:{a}?',
  nameQ: 'Apa makna nama Allah «{name}»?',
}

const STORY_TEXT_MS: StoryNotifText = {
  section: 'Kisah dan faedah',
  hint: 'Pemberitahuan senyap pilihan dengan teks daripada sumber aplikasi. Ia membuka teks penuh beserta sumbernya dan berfungsi tanpa internet.',
  time: 'Masa',
  every: 'Kekerapan',
  daily: 'Setiap hari',
  every2: 'Setiap dua hari',
  weekly: 'Sekali seminggu',
  types: 'Jenis',
  asbab: 'Sebab turunnya ayat',
  qudsi: 'Hadis qudsi hari ini',
  name: 'Nama Allah hari ini',
  salaf: 'Kata-kata salaf',
  quiet: 'Tidak pada waktu solat, tidak antara {from} dan {to}, dan tidak lebih kerap daripada yang anda pilih.',
  timeQuiet: 'Pilih masa antara {to} dan {from}.',
  noneType: 'Pilih sekurang-kurangnya satu jenis.',
  asbabQ: 'Apakah sebab turunnya ayat Quran {s}:{a}?',
  nameQ: 'Apakah maksud nama Allah «{name}»?',
}

const STORY_TEXT_TR: StoryNotifText = {
  section: 'Kıssa ve fayda',
  hint: 'Uygulamanın kaynaklarından bir metinle, isteğe bağlı sessiz bildirim. Metnin tamamını kaynağıyla açar ve internetsiz çalışır.',
  time: 'Saat',
  every: 'Sıklık',
  daily: 'Her gün',
  every2: 'İki günde bir',
  weekly: 'Haftada bir',
  types: 'Türler',
  asbab: 'Nüzul sebebi',
  qudsi: 'Günün kutsî hadisi',
  name: 'Bugünün Allah ismi',
  salaf: 'Selef\'in sözleri',
  quiet: 'Namaz vaktinde asla, {from} ile {to} arasında asla ve seçtiğinizden daha sık değil.',
  timeQuiet: '{to} ile {from} arasında bir saat seçin.',
  noneType: 'En az bir tür seçin.',
  asbabQ: 'Kur\'an {s}:{a} ayetinin nüzul sebebi neydi?',
  nameQ: 'Allah\'ın «{name}» ismi ne anlama geliyor?',
}

const STORY_TEXT_FR: StoryNotifText = {
  section: 'Récit et enseignement',
  hint: 'Une notification discrète et facultative, avec un texte issu des sources de l’application. Elle ouvre le texte complet avec sa source, et fonctionne hors connexion.',
  time: 'Heure',
  every: 'Fréquence',
  daily: 'Chaque jour',
  every2: 'Tous les deux jours',
  weekly: 'Une fois par semaine',
  types: 'Types',
  asbab: 'Circonstance de la révélation',
  qudsi: 'Hadith qudsi du jour',
  name: 'Le Nom d’Allah du jour',
  salaf: 'Paroles des Salaf',
  quiet: 'Jamais à une heure de prière, jamais entre {from} et {to}, et jamais plus souvent que vous ne l’avez choisi.',
  timeQuiet: 'Choisissez une heure entre {to} et {from}.',
  noneType: 'Choisissez au moins un type.',
  asbabQ: 'Quelle était la circonstance de la révélation du verset {s}:{a} du Coran ?',
  nameQ: 'Que signifie le Nom d’Allah « {name} » ?',
}

const STORY_TEXT_ES: StoryNotifText = {
  section: 'Relato y enseñanza',
  hint: 'Una notificación tranquila y opcional con un texto de las fuentes de la aplicación. Abre el texto completo con su fuente y funciona sin internet.',
  time: 'Hora',
  every: 'Frecuencia',
  daily: 'Todos los días',
  every2: 'Cada dos días',
  weekly: 'Una vez a la semana',
  types: 'Tipos',
  asbab: 'Motivo de la revelación',
  qudsi: 'Hadiz qudsi del día',
  name: 'El Nombre de Allah de hoy',
  salaf: 'Dichos de los salaf',
  quiet: 'Nunca a una hora de oración, nunca entre {from} y {to}, y nunca con más frecuencia de la que elegiste.',
  timeQuiet: 'Elige una hora entre {to} y {from}.',
  noneType: 'Elige al menos un tipo.',
  asbabQ: '¿Cuál fue el motivo de la revelación del versículo {s}:{a} del Corán?',
  nameQ: '¿Qué significa el Nombre de Allah «{name}»?',
}

const STORY_TEXT_BN: StoryNotifText = {
  section: 'কাহিনি ও উপকারিতা',
  hint: 'অ্যাপের সূত্র থেকে একটি লেখাসহ ঐচ্ছিক নীরব বিজ্ঞপ্তি। পূর্ণ লেখা তার সূত্রসহ খোলে, এবং ইন্টারনেট ছাড়াও কাজ করে।',
  time: 'সময়',
  every: 'কত ঘন ঘন',
  daily: 'প্রতিদিন',
  every2: 'প্রতি দুই দিনে',
  weekly: 'সপ্তাহে একবার',
  types: 'ধরন',
  asbab: 'নাযিলের প্রেক্ষাপট',
  qudsi: 'আজকের হাদীসে কুদসী',
  name: 'আজকের আল্লাহর নাম',
  salaf: 'সালাফদের উক্তি',
  quiet: 'সালাতের সময়ে কখনো নয়, {from} থেকে {to} পর্যন্ত কখনো নয়, এবং আপনার বেছে নেওয়া সংখ্যার চেয়ে বেশি কখনো নয়।',
  timeQuiet: '{to} ও {from} এর মধ্যে একটি সময় বেছে নিন।',
  noneType: 'অন্তত একটি ধরন বেছে নিন।',
  asbabQ: 'কুরআনের {s}:{a} আয়াতের নাযিলের প্রেক্ষাপট কী ছিল?',
  nameQ: 'আল্লাহর নাম «{name}»-এর অর্থ কী?',
}

const STORY_TEXT_HI: StoryNotifText = {
  section: 'क़िस्सा और फ़ायदा',
  hint: 'ऐप के स्रोतों से एक पाठ वाली वैकल्पिक शांत सूचना। यह पूरा पाठ उसके स्रोत के साथ खोलती है, और इंटरनेट के बिना काम करती है।',
  time: 'समय',
  every: 'कितनी बार',
  daily: 'हर दिन',
  every2: 'हर दो दिन',
  weekly: 'हफ़्ते में एक बार',
  types: 'प्रकार',
  asbab: 'अवतरण का कारण',
  qudsi: 'आज की हदीस-ए-क़ुदसी',
  name: 'आज का अल्लाह का नाम',
  salaf: 'सलफ़ के कथन',
  quiet: 'नमाज़ के समय कभी नहीं, {from} और {to} के बीच कभी नहीं, और आपके चुने हुए से ज़्यादा बार कभी नहीं।',
  timeQuiet: '{to} और {from} के बीच का समय चुनें।',
  noneType: 'कम से कम एक प्रकार चुनें।',
  asbabQ: 'क़ुरआन की आयत {s}:{a} के अवतरण का कारण क्या था?',
  nameQ: 'अल्लाह के नाम «{name}» का क्या अर्थ है?',
}

const STORY_TEXT_BASE: Record<BaseLang, StoryNotifText> = {
  ar: STORY_TEXT_AR,
  en: STORY_TEXT_EN,
  ur: STORY_TEXT_UR,
  id: STORY_TEXT_ID,
  ms: STORY_TEXT_MS,
  tr: STORY_TEXT_TR,
  fr: STORY_TEXT_FR,
  es: STORY_TEXT_ES,
  bn: STORY_TEXT_BN,
  hi: STORY_TEXT_HI,
}

export const STORY_TEXT_TABLE_ID = 'web/src/native/story-notif-strings.ts#STORY_TEXT'
export const STORY_TEXT: Record<Lang, StoryNotifText> = withPacks<StoryNotifText>(STORY_TEXT_TABLE_ID, STORY_TEXT_BASE)

/** The interface language's words: its own table, English for a language with none (the nine whose interface is English). */
export const storyText = (lang: string): StoryNotifText => STORY_TEXT[lang as Lang] ?? STORY_TEXT_EN

/** Whether the words are the interface language's own (false: the English stands in). */
export const storyTextOwn = (lang: string) => lang in STORY_TEXT
