// The new lines of «السماء في المحراب» (add-on 0072-add255 §2). Arabic and English are written by hand; the eight beside
// them (ur id ms tr fr es bn hi) are here, and the 22 later languages are in their packs (web/src/i18n/packs/<code>.json),
// through withPacks, as the app's other tables are. The 23 languages other than so yo ha am ku ps ml are Sonnet drafts of
// the add-on 0072-add237 split, translated from the Arabic after the written search
// (relay/w1/0072-review-queue/translation-search-all-home255-builder256-strings.md), with the Opus review done (stage E2)
// (relay/w1/0072-review-queue/strings255/); so yo ha am ku ps ml (and ko, om lg ln rn ak ff in their interface packs) are
// Opus translations, Sonnet review pending (stage E2). Every other word on the page is the app's own string.
import type { Lang } from '../../../../../shared/api'
import { withPacks } from '../../../i18n/pack-core'

export type MihrabText = {
  /** the look's name in «مظهر يومك» */
  lookName: string
  /** under the golden Kaaba (§2.6): aligned, and off */
  facing: string
  tapToEnable: string
  /** «القبلة ٢٤٤°»: {deg} the bearing in the language's digits */
  qiblaDeg: string
  /** what VoiceOver reads for the Kaaba in each state; {deg} the bearing */
  ariaActive: string
  ariaFacing: string
  ariaOff: string
}

const MIHRAB_AR: MihrabText = {
  lookName: 'الافتراضي',
  facing: 'أنت مستقبل القبلة',
  tapToEnable: 'اضغط لترى اتجاه القبلة',
  qiblaDeg: 'القبلة {deg}°',
  ariaActive: 'القبلة {deg} درجة، اضغط لفتح القبلة',
  ariaFacing: 'أنت مستقبل القبلة، اضغط لفتح القبلة',
  ariaOff: 'القبلة غير مفعّلة، اضغط لفتحها وتفعيلها',
}
const MIHRAB_EN: MihrabText = {
  lookName: 'Default',
  facing: 'You are facing the qibla',
  tapToEnable: 'Tap to turn on the qibla',
  qiblaDeg: 'Qibla {deg}°',
  ariaActive: 'Qibla {deg} degrees, tap to open the qibla',
  ariaFacing: 'You are facing the qibla, tap to open the qibla',
  ariaOff: 'The qibla is off, tap to open it and turn it on',
}
const MIHRAB_UR: MihrabText = {
  lookName: 'طے شدہ',
  facing: 'آپ قبلہ رخ ہیں',
  tapToEnable: 'قبلہ فعال کرنے کے لیے تھپتھپائیں',
  qiblaDeg: 'قبلہ {deg}°',
  ariaActive: 'قبلہ {deg} ڈگری، قبلہ کھولنے کے لیے تھپتھپائیں',
  ariaFacing: 'آپ قبلہ رخ ہیں، قبلہ کھولنے کے لیے تھپتھپائیں',
  ariaOff: 'قبلہ فعال نہیں، اسے کھولنے اور فعال کرنے کے لیے تھپتھپائیں',
}
const MIHRAB_ID: MihrabText = {
  lookName: 'Bawaan',
  facing: 'Anda menghadap kiblat',
  tapToEnable: 'Ketuk untuk mengaktifkan kiblat',
  qiblaDeg: 'Kiblat {deg}°',
  ariaActive: 'Kiblat {deg} derajat, ketuk untuk membuka kiblat',
  ariaFacing: 'Anda menghadap kiblat, ketuk untuk membuka kiblat',
  ariaOff: 'Kiblat nonaktif, ketuk untuk membukanya dan mengaktifkannya',
}
const MIHRAB_MS: MihrabText = {
  lookName: 'Lalai',
  facing: 'Anda menghadap kiblat',
  tapToEnable: 'Ketik untuk mengaktifkan kiblat',
  qiblaDeg: 'Kiblat {deg}°',
  ariaActive: 'Kiblat {deg} darjah, ketik untuk membuka kiblat',
  ariaFacing: 'Anda menghadap kiblat, ketik untuk membuka kiblat',
  ariaOff: 'Kiblat tidak aktif, ketik untuk membukanya dan mengaktifkannya',
}
const MIHRAB_TR: MihrabText = {
  lookName: 'Varsayılan',
  facing: 'Kıbleye dönüksünüz',
  tapToEnable: 'Kıbleyi etkinleştirmek için dokunun',
  qiblaDeg: 'Kıble {deg}°',
  ariaActive: 'Kıble {deg} derece, kıbleyi açmak için dokunun',
  ariaFacing: 'Kıbleye dönüksünüz, kıbleyi açmak için dokunun',
  ariaOff: 'Kıble kapalı, açmak ve etkinleştirmek için dokunun',
}
const MIHRAB_FR: MihrabText = {
  lookName: 'Par défaut',
  facing: 'Vous faites face à la qibla',
  tapToEnable: 'Touchez pour activer la qibla',
  qiblaDeg: 'Qibla {deg}°',
  ariaActive: 'Qibla {deg} degrés, touchez pour ouvrir la qibla',
  ariaFacing: 'Vous faites face à la qibla, touchez pour ouvrir la qibla',
  ariaOff: 'La qibla est désactivée, touchez pour l’ouvrir et l’activer',
}
const MIHRAB_ES: MihrabText = {
  lookName: 'Por defecto',
  facing: 'Estás orientado a la qibla',
  tapToEnable: 'Toca para activar la qibla',
  qiblaDeg: 'Qibla {deg}°',
  ariaActive: 'Qibla {deg} grados, toca para abrir la qibla',
  ariaFacing: 'Estás orientado a la qibla, toca para abrir la qibla',
  ariaOff: 'La qibla está desactivada, toca para abrirla y activarla',
}
const MIHRAB_BN: MihrabText = {
  lookName: 'ডিফল্ট',
  facing: 'আপনি কিবলামুখী',
  tapToEnable: 'কিবলা চালু করতে ট্যাপ করুন',
  qiblaDeg: 'কিবলা {deg}°',
  ariaActive: 'কিবলা {deg} ডিগ্রি, কিবলা খুলতে ট্যাপ করুন',
  ariaFacing: 'আপনি কিবলামুখী, কিবলা খুলতে ট্যাপ করুন',
  ariaOff: 'কিবলা বন্ধ আছে, খুলে চালু করতে ট্যাপ করুন',
}
const MIHRAB_HI: MihrabText = {
  lookName: 'डिफ़ॉल्ट',
  facing: 'आप क़िबला की ओर हैं',
  tapToEnable: 'क़िबला चालू करने के लिए टैप करें',
  qiblaDeg: 'क़िबला {deg}°',
  ariaActive: 'क़िबला {deg} डिग्री, क़िबला खोलने के लिए टैप करें',
  ariaFacing: 'आप क़िबला की ओर हैं, क़िबला खोलने के लिए टैप करें',
  ariaOff: 'क़िबला बंद है, इसे खोलने और चालू करने के लिए टैप करें',
}

export const MIHRAB_TEXT_TABLE_ID = 'web/src/v2/home/mihrab/strings.ts#MIHRAB_TEXT'
/** Through `withPacks` (add-on 0072-add255): the eight here, the later languages in their packs. */
export const MIHRAB_TEXT = withPacks<MihrabText>(MIHRAB_TEXT_TABLE_ID, { ar: MIHRAB_AR, en: MIHRAB_EN, ur: MIHRAB_UR, id: MIHRAB_ID, ms: MIHRAB_MS, tr: MIHRAB_TR, fr: MIHRAB_FR, es: MIHRAB_ES, bn: MIHRAB_BN, hi: MIHRAB_HI })

/** The language's lines: its own table, else the English (never the Arabic). */
export const mihrabText = (lang: Lang): MihrabText => (MIHRAB_TEXT as Record<string, MihrabText | undefined>)[lang] ?? MIHRAB_TEXT.en
/** Every new key, for the report and the later translation stage. */
export const MIHRAB_KEYS = Object.keys(MIHRAB_AR) as (keyof MihrabText)[]

/** «القبلة ٢٤٤°» as the board writes it, the same on every engine (add255 stage C, fix 1): the bearing and its «°» are
 *  one isolate in the line's own direction (U+2067 right-to-left in Arabic script, U+2066 left-to-right otherwise,
 *  closed by U+2069), so the sign always follows the number in reading order (left of it in Arabic, «°٢٤٤», as on the
 *  board; right of it in English, «244°») and never wanders with the engine's resolution of a neutral at the line's end.
 *  Pure (worker/test/home-sections-0072-add255.test.ts). */
export const degIso = (s: string, rtl: boolean) => `${rtl ? '\u2067' : '\u2066'}${s}\u2069`
export const qiblaDegText = (template: string, deg: string, rtl: boolean) => template.replace('{deg}°', degIso(`${deg}°`, rtl)).replace('{deg}', degIso(deg, rtl))

/** add255 §3: the names in «مظهر يومك» for the default look's two sub-options and for the other looks (Arabic and
 *  English by hand, the eight here, the later languages in their packs, as MIHRAB_TEXT; the names are the boards' own). */
export type LooksText = {
  /** the two groups under the default («الافتراضي») */
  archTitle: string
  crestTitle: string
  archLobed: string
  archIwan: string
  archBand: string
  crestDawn: string
  crestIcon: string
  crestCrown: string
  /** the looks «المخطوطة المذهّبة»، «السماء الممتدّة»، «مسار الشمس» and «مسار الشمس بألوانها» (Talal 16 December; ٢ and ٣ of
   *  the manuscript removed) */
  codex1: string
  sky1: string
  sky2: string
  sky3: string
}
const LOOKS_AR: LooksText = {
  archTitle: 'شكل المحراب',
  crestTitle: 'زينة الرأس',
  archLobed: 'المفصّص',
  archIwan: 'إيوان',
  archBand: 'إطار مزخرف',
  crestDawn: 'فجر ذهبي',
  crestIcon: 'مثل الأيقونة',
  crestCrown: 'تاج المخطوطة',
  codex1: 'المخطوطة المذهّبة',
  sky1: 'السماء الممتدّة',
  sky2: 'مسار الشمس',
  sky3: 'مسار الشمس بألوانها',
}
const LOOKS_EN: LooksText = {
  archTitle: 'Mihrab shape',
  crestTitle: 'Header ornament',
  archLobed: 'Lobed',
  archIwan: 'Iwan',
  archBand: 'Decorated frame',
  crestDawn: 'Golden dawn',
  crestIcon: 'Like the icon',
  crestCrown: 'Manuscript crown',
  codex1: 'The gilded manuscript',
  sky1: 'The open sky',
  sky2: 'The sun’s path',
  sky3: 'The sun’s path in its colours',
}
const LOOKS_UR: LooksText = {
  archTitle: 'محراب کی شکل',
  crestTitle: 'سرِ صفحہ کی آرائش',
  archLobed: 'برگ دار',
  archIwan: 'ایوان',
  archBand: 'آرائشی فریم',
  crestDawn: 'سنہری سحر',
  crestIcon: 'آئیکن جیسا',
  crestCrown: 'مخطوطے کا تاج',
  codex1: 'سنہری مخطوطہ',
  sky1: 'پھیلا ہوا آسمان',
  sky2: 'سورج کا راستہ',
  sky3: 'سورج کا راستہ اپنے رنگوں میں',
}
const LOOKS_ID: LooksText = {
  archTitle: 'Bentuk mihrab',
  crestTitle: 'Hiasan kepala halaman',
  archLobed: 'Berlekuk',
  archIwan: 'Iwan',
  archBand: 'Bingkai berhias',
  crestDawn: 'Fajar emas',
  crestIcon: 'Seperti ikon',
  crestCrown: 'Mahkota manuskrip',
  codex1: 'Manuskrip berlapis emas',
  sky1: 'Langit terbentang',
  sky2: 'Lintasan matahari',
  sky3: 'Lintasan matahari dengan warnanya',
}
const LOOKS_MS: LooksText = {
  archTitle: 'Bentuk mihrab',
  crestTitle: 'Hiasan kepala halaman',
  archLobed: 'Berlekuk',
  archIwan: 'Iwan',
  archBand: 'Bingkai berhias',
  crestDawn: 'Fajar emas',
  crestIcon: 'Seperti ikon',
  crestCrown: 'Mahkota manuskrip',
  codex1: 'Manuskrip bersepuh emas',
  sky1: 'Langit terbentang',
  sky2: 'Laluan matahari',
  sky3: 'Laluan matahari dengan warnanya',
}
const LOOKS_TR: LooksText = {
  archTitle: 'Mihrap biçimi',
  crestTitle: 'Başlık süsü',
  archLobed: 'Dilimli',
  archIwan: 'İvan',
  archBand: 'Süslü çerçeve',
  crestDawn: 'Altın şafak',
  crestIcon: 'Simge gibi',
  crestCrown: 'Yazma tacı',
  codex1: 'Tezhipli yazma',
  sky1: 'Uzanan gökyüzü',
  sky2: 'Güneşin yolu',
  sky3: 'Renkleriyle güneşin yolu',
}
const LOOKS_FR: LooksText = {
  archTitle: 'Forme du mihrab',
  crestTitle: 'Ornement d’en-tête',
  archLobed: 'Polylobé',
  archIwan: 'Iwan',
  archBand: 'Cadre décoré',
  crestDawn: 'Aube dorée',
  crestIcon: 'Comme l’icône',
  crestCrown: 'Couronne de manuscrit',
  codex1: 'Le manuscrit doré',
  sky1: 'Le ciel étendu',
  sky2: 'La course du soleil',
  sky3: 'La course du soleil et ses couleurs',
}
const LOOKS_ES: LooksText = {
  archTitle: 'Forma del mihrab',
  crestTitle: 'Adorno de la cabecera',
  archLobed: 'Polilobulado',
  archIwan: 'Iwán',
  archBand: 'Marco decorado',
  crestDawn: 'Alba dorada',
  crestIcon: 'Como el icono',
  crestCrown: 'Corona del manuscrito',
  codex1: 'El manuscrito dorado',
  sky1: 'El cielo extendido',
  sky2: 'El camino del sol',
  sky3: 'El camino del sol con sus colores',
}
const LOOKS_BN: LooksText = {
  archTitle: 'মিহরাবের আকার',
  crestTitle: 'শিরোভাগের অলংকরণ',
  archLobed: 'খাঁজকাটা',
  archIwan: 'ইওয়ান',
  archBand: 'অলংকৃত ফ্রেম',
  crestDawn: 'সোনালি ভোর',
  crestIcon: 'আইকনের মতো',
  crestCrown: 'পাণ্ডুলিপির মুকুট',
  codex1: 'সোনালি পাণ্ডুলিপি',
  sky1: 'বিস্তৃত আকাশ',
  sky2: 'সূর্যের পথ',
  sky3: 'সূর্যের পথ, তার রঙে',
}
const LOOKS_HI: LooksText = {
  archTitle: 'मेहराब का आकार',
  crestTitle: 'शीर्ष की सजावट',
  archLobed: 'पर्णाकार',
  archIwan: 'ईवान',
  archBand: 'सजावटी फ़्रेम',
  crestDawn: 'सुनहरी भोर',
  crestIcon: 'आइकन जैसा',
  crestCrown: 'पांडुलिपि का मुकुट',
  codex1: 'सुनहरी पांडुलिपि',
  sky1: 'फैला हुआ आकाश',
  sky2: 'सूरज का रास्ता',
  sky3: 'सूरज का रास्ता, उसके रंगों में',
}

export const LOOKS_TEXT_TABLE_ID = 'web/src/v2/home/mihrab/strings.ts#LOOKS_TEXT'
const LOOKS_TEXT = withPacks<LooksText>(LOOKS_TEXT_TABLE_ID, { ar: LOOKS_AR, en: LOOKS_EN, ur: LOOKS_UR, id: LOOKS_ID, ms: LOOKS_MS, tr: LOOKS_TR, fr: LOOKS_FR, es: LOOKS_ES, bn: LOOKS_BN, hi: LOOKS_HI })
export const looksText = (lang: Lang): LooksText => (LOOKS_TEXT as Record<string, LooksText | undefined>)[lang] ?? LOOKS_TEXT.en
export const LOOKS_KEYS = Object.keys(LOOKS_AR) as (keyof LooksText)[]
