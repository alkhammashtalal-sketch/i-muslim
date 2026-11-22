// «الترجمة قيد التنفيذ» and «اسأل عن معناه» (add-on 0072-add241 §1; Talal 22 November 22:33 and 22:41): where the reader's
// language has no translation of an explanation and the Arabic stands in its place, one quiet line saying its translation
// is on the way, and a button that opens the device's mail app to the support address. Every string is in the reader's
// interface language, never Arabic unless the interface is Arabic; «اسأل عن معناه» is the button's meaning, not its text
// in every language.
// Add-ons 0072-add242 §2 and add243 §1, §5: the «ترجمة فورية» keys (instant…), Arabic and English here, the rest pending
// with add241's keys under the same rules (relay/w1/0072-review-queue/add241-strings.json, appended).
// Add-on 0072-add243 §1 (over add241 where it touches): the line, then one quiet row: [«ترجمة فورية», another agent's slot,
// instant-slot.ts] [«ما فهمت؟», which drafts the question in «اسأل»] [«راسلنا», a small text link to the mail].
//
// Arabic and English are written here. PENDING TRANSLATION: the eight beside them (ur … hi) hold English's text until
// the translators of add-on 0072-add241 §1.3 (add237 §3: Haiku translates, Sonnet reviews, the gate) write their own;
// the later languages read English's from their packs until then (web/src/i18n/pack-core.ts), the 16 world languages
// the same (their packs, else English), and the nine whose interface is still English keep English like the rest of it.
// The list of keys, their context and the files to fill: relay/w1/0072-review-queue/add241-strings.json. The languages
// still to be written are ADD241_PENDING below; worker/test/pending-translation-0072-add241.test.ts holds it exact, so
// it only shrinks as each language arrives.
import type { Lang } from '../../../../shared/api'
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'

export type PendingStrings = {
  /** The quiet line above the Arabic. */
  note: string
  /** «ما فهمت؟»: the row's secondary button (add-on 0072-add243 §1), which opens «اسأل» with the question drafted. */
  unclear: string
  /** Its name for a screen reader: its visible words first (WCAG 2.5.3), then what it does. */
  unclearLabel: string
  /** «راسلنا»: the row's small text link that opens the device's mail app (add-on 0072-add241 §1.2). */
  mail: string
  /** Its name for a screen reader: its visible word first, then that it opens the mail app. */
  mailLabel: string
  /** The one line the mail's body starts with; the reader writes the question under it. */
  mailBody: string
  /** The short line shown when no mail app opened and the address was copied instead. */
  copied: string
  /** The question «ما فهمت؟» drafts in the question box, by what stands in Arabic; {ref} is the verse (2:255), the
   *  hadith's number, or the Name as written. The reader reads it and sends it, under «اسأل»'s own rules. */
  draftTafsir: string
  draftHadithSharh: string
  draftHadithBenefits: string
  draftNamesSharh: string
  /** «ترجمة فورية» (add-ons 0072-add242 §2, add243 §1): the row's main button, shown only where the iPhone can translate
   *  the pair on the device. */
  instant: string
  /** Its name for a screen reader: its visible words first, then that the device translates the text. */
  instantLabel: string
  /** The button's words while the device translates. */
  instantBusy: string
  /** The fixed label above the instant translation, under the Arabic (add242 §2.4). */
  instantNote: string
  /** «إخفاء»: the small link that hides the instant translation (add243 §5.2). */
  instantHide: string
  /** Its name for a screen reader: its visible word first, then what it hides. */
  instantHideLabel: string
  /** The quiet line when the device could not translate now (the Arabic stays as it is). */
  instantFailed: string
}

const AR: PendingStrings = {
  note: 'ترجمة هذا النص إلى لغتك قيد التنفيذ',
  unclear: 'ما فهمت؟',
  unclearLabel: 'ما فهمت؟ اسأل عن معنى هذا النص',
  mail: 'راسلنا',
  mailLabel: 'راسلنا، يفتح تطبيق البريد',
  mailBody: 'اكتب هنا سؤالك عن معنى هذا النص.',
  copied: 'نُسخ البريد',
  draftTafsir: 'ما معنى تفسير الآية {ref}؟',
  draftHadithSharh: 'ما معنى شرح الحديث رقم {ref}؟',
  draftHadithBenefits: 'ما فوائد الحديث رقم {ref}؟',
  draftNamesSharh: 'ما معنى اسم الله {ref}؟',
  instant: 'ترجمة فورية',
  instantLabel: 'ترجمة فورية، يترجم جهازك هذا النص',
  instantBusy: 'جارٍ الترجمة…',
  instantNote: 'ترجمة آلية فورية، غير مراجعة',
  instantHide: 'إخفاء',
  instantHideLabel: 'إخفاء الترجمة الفورية',
  instantFailed: 'تعذّرت الترجمة الآن، والنص العربي كما هو',
}
const EN: PendingStrings = {
  note: 'The translation of this text into your language is in progress',
  unclear: 'Not clear?',
  unclearLabel: 'Not clear? Ask about the meaning of this text',
  mail: 'Write to us',
  mailLabel: 'Write to us, opens your mail app',
  mailBody: 'Please write your question about the meaning of this text here.',
  copied: 'Email address copied',
  draftTafsir: 'What does the tafsir of ayah {ref} mean?',
  draftHadithSharh: 'What does the explanation of hadith number {ref} mean?',
  draftHadithBenefits: 'What are the benefits of hadith number {ref}?',
  draftNamesSharh: 'What does the name of Allah {ref} mean?',
  instant: 'Instant translation',
  instantLabel: 'Instant translation, your device translates this text',
  instantBusy: 'Translating…',
  instantNote: 'Instant machine translation, not reviewed',
  instantHide: 'Hide',
  instantHideLabel: 'Hide the instant translation',
  instantFailed: 'The translation could not be made now; the Arabic text stays as it is',
}

// PENDING TRANSLATION (add241 §1.3): English's text until each language's own is written. Replace `EN` by the
// language's object and remove its code from ADD241_PENDING.
const PENDING_TR_BASE: Record<BaseLang, PendingStrings> = {
  ar: AR,
  en: EN,
  ur: EN,
  id: EN,
  ms: EN,
  tr: EN,
  fr: EN,
  es: EN,
  bn: EN,
  hi: EN,
}

export const PENDING_TR_TABLE_ID = 'web/src/v2/pending/strings.ts#PENDING_TR'
export const PENDING_TR: Record<Lang, PendingStrings> = withPacks<PendingStrings>(PENDING_TR_TABLE_ID, PENDING_TR_BASE)

/** The interface languages that still read English's text for these strings (the 32's eight and later languages, and the
 *  seven world languages that carry their own interface). Not listed, by design: Arabic and English (written here) and
 *  the nine world languages whose whole interface is still English (aa dag kbd nqo yao mos luy ilp mdh). */
export const ADD241_PENDING: readonly string[] = [
  // the eight beside Arabic and English (this file)
  'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi',
  // the later languages of the 32 (web/src/i18n/packs/<code>.json)
  'am', 'az', 'bs', 'de', 'fa', 'ha', 'it', 'ja', 'ku', 'ml', 'ps', 'pt', 'ru', 'so', 'sw', 'ta', 'th', 'tl', 'uz', 'vi', 'yo', 'zh',
  // the world languages with their own interface (web/src/anylang/ready-ui/ko.json, scripts/anylang/ui-human-1.3.1/<code>.json)
  'ko', 'om', 'lg', 'ln', 'rn', 'ak', 'ff',
]
