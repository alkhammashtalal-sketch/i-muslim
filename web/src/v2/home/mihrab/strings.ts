// The new lines of «السماء في المحراب» (add-on 0072-add255 §2). Arabic and English only, in this stage: the other
// languages are translated later under the standing rule (search approved translations first; never English in place
// of a mother tongue), so here they read English, as every untranslated key of the app does (i18n/pack-core.ts:
// a later language reads English where its pack has none; the eight of the ten likewise), and each is listed as a gap
// in scripts/i18n/complete-baseline.json until it is written. Every other word on the page is the app's own string.
import type { Lang } from '../../../../../shared/api'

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

const MIHRAB_TEXT: { ar: MihrabText; en: MihrabText } = {
  ar: {
    lookName: 'السماء في المحراب',
    facing: 'أنت مستقبل القبلة',
    tapToEnable: 'اضغط لتفعيل القبلة',
    qiblaDeg: 'القبلة {deg}°',
    ariaActive: 'القبلة {deg} درجة، اضغط لفتح القبلة',
    ariaFacing: 'أنت مستقبل القبلة، اضغط لفتح القبلة',
    ariaOff: 'القبلة غير مفعّلة، اضغط لفتحها وتفعيلها',
  },
  en: {
    lookName: 'The sky in the mihrab',
    facing: 'You are facing the qibla',
    tapToEnable: 'Tap to turn on the qibla',
    qiblaDeg: 'Qibla {deg}°',
    ariaActive: 'Qibla {deg} degrees, tap to open the qibla',
    ariaFacing: 'You are facing the qibla, tap to open the qibla',
    ariaOff: 'The qibla is off, tap to open it and turn it on',
  },
}

/** The language's lines: Arabic or English as written; any other language English for now (see the head). */
export const mihrabText = (lang: Lang): MihrabText => (lang === 'ar' ? MIHRAB_TEXT.ar : MIHRAB_TEXT.en)
/** Every new key, for the report and the later translation stage. */
export const MIHRAB_KEYS = Object.keys(MIHRAB_TEXT.ar) as (keyof MihrabText)[]

/** «القبلة ٢٤٤°» as the board writes it, the same on every engine (add255 stage C, fix 1): the bearing and its «°» are
 *  one isolate in the line's own direction (U+2067 right-to-left in Arabic script, U+2066 left-to-right otherwise,
 *  closed by U+2069), so the sign always follows the number in reading order (left of it in Arabic, «°٢٤٤», as on the
 *  board; right of it in English, «244°») and never wanders with the engine's resolution of a neutral at the line's end.
 *  Pure (worker/test/home-sections-0072-add255.test.ts). */
export const degIso = (s: string, rtl: boolean) => `${rtl ? '\u2067' : '\u2066'}${s}\u2069`
export const qiblaDegText = (template: string, deg: string, rtl: boolean) => template.replace('{deg}°', degIso(`${deg}°`, rtl)).replace('{deg}', degIso(deg, rtl))

/** add255 §3: the names in «مظهر يومك» for the default look's two sub-options and for the other looks (Arabic and
 *  English only in this stage, as MIHRAB_TEXT; the names are the boards' own). */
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
const LOOKS_TEXT: { ar: LooksText; en: LooksText } = {
  ar: {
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
  },
  en: {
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
  },
}
export const looksText = (lang: Lang): LooksText => (lang === 'ar' ? LOOKS_TEXT.ar : LOOKS_TEXT.en)
export const LOOKS_KEYS = Object.keys(LOOKS_TEXT.ar) as (keyof LooksText)[]
