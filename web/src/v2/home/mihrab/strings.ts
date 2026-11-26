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
  lookName: 'السماء في المحراب',
  facing: 'أنت مستقبل القبلة',
  tapToEnable: 'اضغط لتفعيل القبلة',
  qiblaDeg: 'القبلة {deg}°',
  ariaActive: 'القبلة {deg} درجة، اضغط لفتح القبلة',
  ariaFacing: 'أنت مستقبل القبلة، اضغط لفتح القبلة',
  ariaOff: 'القبلة غير مفعّلة، اضغط لفتحها وتفعيلها',
}
const MIHRAB_EN: MihrabText = {
  lookName: 'The sky in the mihrab',
  facing: 'You are facing the qibla',
  tapToEnable: 'Tap to turn on the qibla',
  qiblaDeg: 'Qibla {deg}°',
  ariaActive: 'Qibla {deg} degrees, tap to open the qibla',
  ariaFacing: 'You are facing the qibla, tap to open the qibla',
  ariaOff: 'The qibla is off, tap to open it and turn it on',
}
const MIHRAB_UR: MihrabText = {
  lookName: 'محراب میں آسمان',
  facing: 'آپ قبلہ رخ ہیں',
  tapToEnable: 'قبلہ فعال کرنے کے لیے تھپتھپائیں',
  qiblaDeg: 'قبلہ {deg}°',
  ariaActive: 'قبلہ {deg} ڈگری، قبلہ کھولنے کے لیے تھپتھپائیں',
  ariaFacing: 'آپ قبلہ رخ ہیں، قبلہ کھولنے کے لیے تھپتھپائیں',
  ariaOff: 'قبلہ فعال نہیں، اسے کھولنے اور فعال کرنے کے لیے تھپتھپائیں',
}
const MIHRAB_ID: MihrabText = {
  lookName: 'Langit di dalam mihrab',
  facing: 'Anda menghadap kiblat',
  tapToEnable: 'Ketuk untuk mengaktifkan kiblat',
  qiblaDeg: 'Kiblat {deg}°',
  ariaActive: 'Kiblat {deg} derajat, ketuk untuk membuka kiblat',
  ariaFacing: 'Anda menghadap kiblat, ketuk untuk membuka kiblat',
  ariaOff: 'Kiblat nonaktif, ketuk untuk membukanya dan mengaktifkannya',
}
const MIHRAB_MS: MihrabText = {
  lookName: 'Langit dalam mihrab',
  facing: 'Anda menghadap kiblat',
  tapToEnable: 'Ketik untuk mengaktifkan kiblat',
  qiblaDeg: 'Kiblat {deg}°',
  ariaActive: 'Kiblat {deg} darjah, ketik untuk membuka kiblat',
  ariaFacing: 'Anda menghadap kiblat, ketik untuk membuka kiblat',
  ariaOff: 'Kiblat tidak aktif, ketik untuk membukanya dan mengaktifkannya',
}
const MIHRAB_TR: MihrabText = {
  lookName: 'Mihrapta gökyüzü',
  facing: 'Kıbleye dönüksünüz',
  tapToEnable: 'Kıbleyi etkinleştirmek için dokunun',
  qiblaDeg: 'Kıble {deg}°',
  ariaActive: 'Kıble {deg} derece, kıbleyi açmak için dokunun',
  ariaFacing: 'Kıbleye dönüksünüz, kıbleyi açmak için dokunun',
  ariaOff: 'Kıble kapalı, açmak ve etkinleştirmek için dokunun',
}
const MIHRAB_FR: MihrabText = {
  lookName: 'Le ciel dans le mihrab',
  facing: 'Vous faites face à la qibla',
  tapToEnable: 'Touchez pour activer la qibla',
  qiblaDeg: 'Qibla {deg}°',
  ariaActive: 'Qibla {deg} degrés, touchez pour ouvrir la qibla',
  ariaFacing: 'Vous faites face à la qibla, touchez pour ouvrir la qibla',
  ariaOff: 'La qibla est désactivée, touchez pour l’ouvrir et l’activer',
}
const MIHRAB_ES: MihrabText = {
  lookName: 'El cielo en el mihrab',
  facing: 'Estás orientado a la qibla',
  tapToEnable: 'Toca para activar la qibla',
  qiblaDeg: 'Qibla {deg}°',
  ariaActive: 'Qibla {deg} grados, toca para abrir la qibla',
  ariaFacing: 'Estás orientado a la qibla, toca para abrir la qibla',
  ariaOff: 'La qibla está desactivada, toca para abrirla y activarla',
}
const MIHRAB_BN: MihrabText = {
  lookName: 'মিহরাবে আকাশ',
  facing: 'আপনি কিবলামুখী',
  tapToEnable: 'কিবলা চালু করতে ট্যাপ করুন',
  qiblaDeg: 'কিবলা {deg}°',
  ariaActive: 'কিবলা {deg} ডিগ্রি, কিবলা খুলতে ট্যাপ করুন',
  ariaFacing: 'আপনি কিবলামুখী, কিবলা খুলতে ট্যাপ করুন',
  ariaOff: 'কিবলা বন্ধ আছে, খুলে চালু করতে ট্যাপ করুন',
}
const MIHRAB_HI: MihrabText = {
  lookName: 'मेहराब में आकाश',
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
  /** the two groups under «السماء في المحراب» */
  archTitle: string
  crestTitle: string
  archLobed: string
  archIwan: string
  archBand: string
  crestDawn: string
  crestIcon: string
  crestCrown: string
  /** the looks «المخطوطة المذهّبة ١، ٢، ٣» and «السماء الممتدّة ١، ٢، ٣» */
  codex1: string
  codex2: string
  codex3: string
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
  codex1: 'المخطوطة المذهّبة ١',
  codex2: 'المخطوطة المذهّبة ٢',
  codex3: 'المخطوطة المذهّبة ٣',
  sky1: 'السماء الممتدّة ١',
  sky2: 'السماء الممتدّة ٢',
  sky3: 'السماء الممتدّة ٣',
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
  codex1: 'The gilded manuscript 1',
  codex2: 'The gilded manuscript 2',
  codex3: 'The gilded manuscript 3',
  sky1: 'The open sky 1',
  sky2: 'The open sky 2',
  sky3: 'The open sky 3',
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
  codex1: 'سنہری مخطوطہ ۱',
  codex2: 'سنہری مخطوطہ ۲',
  codex3: 'سنہری مخطوطہ ۳',
  sky1: 'پھیلا ہوا آسمان ۱',
  sky2: 'پھیلا ہوا آسمان ۲',
  sky3: 'پھیلا ہوا آسمان ۳',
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
  codex1: 'Manuskrip berlapis emas 1',
  codex2: 'Manuskrip berlapis emas 2',
  codex3: 'Manuskrip berlapis emas 3',
  sky1: 'Langit terbentang 1',
  sky2: 'Langit terbentang 2',
  sky3: 'Langit terbentang 3',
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
  codex1: 'Manuskrip bersepuh emas 1',
  codex2: 'Manuskrip bersepuh emas 2',
  codex3: 'Manuskrip bersepuh emas 3',
  sky1: 'Langit terbentang 1',
  sky2: 'Langit terbentang 2',
  sky3: 'Langit terbentang 3',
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
  codex1: 'Tezhipli yazma 1',
  codex2: 'Tezhipli yazma 2',
  codex3: 'Tezhipli yazma 3',
  sky1: 'Uzanan gökyüzü 1',
  sky2: 'Uzanan gökyüzü 2',
  sky3: 'Uzanan gökyüzü 3',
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
  codex1: 'Le manuscrit doré 1',
  codex2: 'Le manuscrit doré 2',
  codex3: 'Le manuscrit doré 3',
  sky1: 'Le ciel étendu 1',
  sky2: 'Le ciel étendu 2',
  sky3: 'Le ciel étendu 3',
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
  codex1: 'El manuscrito dorado 1',
  codex2: 'El manuscrito dorado 2',
  codex3: 'El manuscrito dorado 3',
  sky1: 'El cielo extendido 1',
  sky2: 'El cielo extendido 2',
  sky3: 'El cielo extendido 3',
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
  codex1: 'সোনালি পাণ্ডুলিপি ১',
  codex2: 'সোনালি পাণ্ডুলিপি ২',
  codex3: 'সোনালি পাণ্ডুলিপি ৩',
  sky1: 'বিস্তৃত আকাশ ১',
  sky2: 'বিস্তৃত আকাশ ২',
  sky3: 'বিস্তৃত আকাশ ৩',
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
  codex1: 'सुनहरी पांडुलिपि 1',
  codex2: 'सुनहरी पांडुलिपि 2',
  codex3: 'सुनहरी पांडुलिपि 3',
  sky1: 'फैला हुआ आकाश 1',
  sky2: 'फैला हुआ आकाश 2',
  sky3: 'फैला हुआ आकाश 3',
}

export const LOOKS_TEXT_TABLE_ID = 'web/src/v2/home/mihrab/strings.ts#LOOKS_TEXT'
const LOOKS_TEXT = withPacks<LooksText>(LOOKS_TEXT_TABLE_ID, { ar: LOOKS_AR, en: LOOKS_EN, ur: LOOKS_UR, id: LOOKS_ID, ms: LOOKS_MS, tr: LOOKS_TR, fr: LOOKS_FR, es: LOOKS_ES, bn: LOOKS_BN, hi: LOOKS_HI })
export const looksText = (lang: Lang): LooksText => (LOOKS_TEXT as Record<string, LooksText | undefined>)[lang] ?? LOOKS_TEXT.en
export const LOOKS_KEYS = Object.keys(LOOKS_AR) as (keyof LooksText)[]
