// «صمّم صفحتك»'s lines (add-on 0072-add256 §6): Arabic and English only in this stage, as add255's (mihrab/strings.ts);
// stage E writes the other languages after searching for approved translations first, and until then they read
// English (listed in scripts/i18n/complete-baseline.json). The names are the board's own (Builder, go.md 15:33).
import type { Lang } from '../../../../../shared/api'

export type BuilderText = {
  title: string
  entryHint: string
  start: string
  resume: string
  readyLooks: string
  stepOf: string
  next: string
  prev: string
  close: string
  baseTitle: string
  baseHint: string
  basePaper: string
  baseSky: string
  baseNote: string
  heroTitle: string
  heroHint: string
  tabCrest: string
  tabArch: string
  nextTitle: string
  nextHint: string
  askTitle: string
  askHint: string
  tilesTitle: string
  tilesHint: string
  nameTitle: string
  nameHint: string
  cardsTitle: string
  cardsHint: string
  withSky: string
  withPaper: string
  needSky: string
  needPaper: string
  changeBase: string
  cancel: string
  changed: string
  readyTitle: string
  apply: string
  edit: string
  revert: string
  mine: string
  preview: string
  selected: string
  notSelected: string
  optionAria: string
  /** the skins' names, by registry id */
  names: Record<string, string>
}

const AR: BuilderText = {
  title: 'صمّم صفحتك',
  entryHint: 'اختر كل جزء من صفحتك من التصاميم الجاهزة، وشوفها تتغير قدامك.',
  start: 'ابدأ',
  resume: 'أكمل تصميمك',
  readyLooks: 'التصاميم الجاهزة',
  stepOf: '{n} من {total}',
  next: 'التالي',
  prev: 'السابق',
  close: 'رجوع',
  baseTitle: 'اختر أساس صفحتك',
  baseHint: 'الأساس هو اللي تحت كل شي. بعده نعرض لك بس الأجزاء اللي تناسبه.',
  basePaper: 'ورق المخطوطة',
  baseSky: 'السماء',
  baseNote: 'الأجزاء الزجاجية تحتاج سماء خلفها، وأجزاء المخطوطة تحتاج ورق. كذا تطلع صفحتك جميلة دائمًا.',
  heroTitle: 'الرأس',
  heroHint: 'المحراب والسماء وما فوقها',
  tabCrest: 'زينة الرأس',
  tabArch: 'شكل المحراب',
  nextTitle: 'الصلاة القادمة',
  nextHint: 'وقت الصلاة القادمة وجدول اليوم',
  askTitle: 'اسأل',
  askHint: 'إطار صندوق السؤال',
  tilesTitle: 'يومك',
  tilesHint: 'اختصارات يومك',
  nameTitle: 'هو الله',
  nameHint: 'اسم الله لليوم',
  cardsTitle: 'البطاقات',
  cardsHint: 'بطاقات يومك تحت الاختصارات',
  withSky: 'مع أساس السماء',
  withPaper: 'مع أساس الورق',
  needSky: 'يحتاج أساس السماء. نغيّر الأساس؟',
  needPaper: 'يحتاج أساس الورق. نغيّر الأساس؟',
  changeBase: 'غيّر الأساس',
  cancel: 'إلغاء',
  changed: 'تغيّر مع الأساس: {list}',
  readyTitle: 'صفحتك جاهزة',
  apply: 'اعتمد تصميمي',
  edit: 'عدّل جزء',
  revert: 'رجوع للتصميم الافتراضي',
  mine: 'تصميمي',
  preview: 'معاينة صفحتك',
  selected: 'محدد',
  notSelected: 'غير محدد',
  optionAria: '{name}، {state}، الخطوة {n} من {total}',
  names: {
    'crest-dawn': 'فجر ذهبي',
    'crest-crown': 'تاج المخطوطة',
    'crest-icon': 'مثل الأيقونة',
    'mihrab-lobed': 'المفصّص',
    'mihrab-iwan': 'إيوان',
    'mihrab-band': 'إطار مزخرف',
    'codex1-hero': 'المخطوطة ١',
    'codex2-hero': 'المخطوطة ٢',
    'codex3-hero': 'المخطوطة ٣',
    'sky1-hero': 'السماء الممتدّة ١',
    'sky2-hero': 'السماء الممتدّة ٢',
    'sky3-hero': 'السماء الممتدّة ٣',
    'next-glyphs': 'مع رموز الشمس',
    'next-lattice': 'الجدول المذهّب',
    'next-simple': 'الجدول البسيط',
    'next-glass-strip': 'شريط الزجاج',
    'next-glass-arc': 'بطاقة السماء ١',
    'next-glass-ring': 'بطاقة السماء ٢',
    'ask-capsule': 'اسأل بالكبسولة',
    'ask-codex1': 'إطار المخطوطة ١',
    'ask-codex2': 'إطار المخطوطة ٢',
    'ask-corners': 'إطار المخطوطة ٣',
    'ask-glass-bar': 'شريط الزجاج',
    'tiles-stars': 'نجوم يومك',
    'tiles-shamsa': 'شمسات المخطوطة',
    'tiles-khatam': 'خواتم المخطوطة',
    'tiles-squircle': 'مربعات الزجاج',
    'name-niche': 'محراب الاسم',
    'name-panel': 'لوح المخطوطة',
    'name-arch': 'قوس المخطوطة',
    'name-lapis': 'اللوح اللازوردي',
    'cards-surah': 'بطاقات المخطوطة',
    'cards-codex1': 'أقسام المخطوطة ١',
    'cards-codex2': 'أقسام المخطوطة ٢',
    'cards-glass': 'بطاقات الزجاج',
  },
}

const EN: BuilderText = {
  title: 'Design your page',
  entryHint: 'Choose each part of your page from the ready designs, and watch it change as you go.',
  start: 'Start',
  resume: 'Continue your design',
  readyLooks: 'Ready designs',
  stepOf: '{n} of {total}',
  next: 'Next',
  prev: 'Back',
  close: 'Close',
  baseTitle: 'Choose your page’s base',
  baseHint: 'The base is under everything. After it, we show you only the parts that suit it.',
  basePaper: 'Manuscript paper',
  baseSky: 'The sky',
  baseNote: 'Glass parts need the sky behind them, and manuscript parts need paper. That way your page always looks beautiful.',
  heroTitle: 'The header',
  heroHint: 'The mihrab, the sky and what is above them',
  tabCrest: 'Header ornament',
  tabArch: 'Mihrab shape',
  nextTitle: 'Next prayer',
  nextHint: 'The next prayer’s time and the day’s table',
  askTitle: 'Ask',
  askHint: 'The frame of the question box',
  tilesTitle: 'Your day',
  tilesHint: 'Your day’s shortcuts',
  nameTitle: 'He is Allah',
  nameHint: 'The Name of Allah for the day',
  cardsTitle: 'The cards',
  cardsHint: 'Your day’s cards under the shortcuts',
  withSky: 'With the sky base',
  withPaper: 'With the paper base',
  needSky: 'This needs the sky base. Change the base?',
  needPaper: 'This needs the paper base. Change the base?',
  changeBase: 'Change the base',
  cancel: 'Cancel',
  changed: 'Changed with the base: {list}',
  readyTitle: 'Your page is ready',
  apply: 'Use my design',
  edit: 'Edit a part',
  revert: 'Back to the default design',
  mine: 'My design',
  preview: 'Preview of your page',
  selected: 'selected',
  notSelected: 'not selected',
  optionAria: '{name}, {state}, step {n} of {total}',
  names: {
    'crest-dawn': 'Golden dawn',
    'crest-crown': 'Manuscript crown',
    'crest-icon': 'Like the icon',
    'mihrab-lobed': 'Lobed',
    'mihrab-iwan': 'Iwan',
    'mihrab-band': 'Decorated frame',
    'codex1-hero': 'Manuscript 1',
    'codex2-hero': 'Manuscript 2',
    'codex3-hero': 'Manuscript 3',
    'sky1-hero': 'The open sky 1',
    'sky2-hero': 'The open sky 2',
    'sky3-hero': 'The open sky 3',
    'next-glyphs': 'With the sun’s signs',
    'next-lattice': 'The gilded table',
    'next-simple': 'The simple table',
    'next-glass-strip': 'Glass strip',
    'next-glass-arc': 'Sky card 1',
    'next-glass-ring': 'Sky card 2',
    'ask-capsule': 'Ask in the capsule',
    'ask-codex1': 'Manuscript frame 1',
    'ask-codex2': 'Manuscript frame 2',
    'ask-corners': 'Manuscript frame 3',
    'ask-glass-bar': 'Glass bar',
    'tiles-stars': 'Your day’s stars',
    'tiles-shamsa': 'Manuscript shamsas',
    'tiles-khatam': 'Manuscript khatams',
    'tiles-squircle': 'Glass squares',
    'name-niche': 'The Name’s mihrab',
    'name-panel': 'Manuscript panel',
    'name-arch': 'Manuscript arch',
    'name-lapis': 'Lapis panel',
    'cards-surah': 'Manuscript cards',
    'cards-codex1': 'Manuscript sections 1',
    'cards-codex2': 'Manuscript sections 2',
    'cards-glass': 'Glass cards',
  },
}

const BUILDER_TEXT: { ar: BuilderText; en: BuilderText } = { ar: AR, en: EN }
export const builderText = (lang: Lang | string): BuilderText => (lang === 'ar' ? BUILDER_TEXT.ar : BUILDER_TEXT.en)
export const BUILDER_KEYS = Object.keys(AR) as (keyof BuilderText)[]
export const fillB = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))
