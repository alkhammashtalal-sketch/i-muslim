// «الترجمة قيد التنفيذ» and «اسأل عن معناه» (add-on 0072-add241 §1): when the note shows, and the mail the button opens.
// Pure, so worker/test/pending-translation-0072-add241.test.ts reads what the screens decide. Nothing is sent by the app
// and no server is called: the button only opens the device's own mail app with a prefilled message (privacy unchanged).

/** The support address (docs/PRIVACY.md, reply 0038). */
export const SUPPORT_EMAIL = 'imuslim.support@gmail.com'

/** What stands in Arabic: al-Muyassar in the ayah panel, a hadith's explanation or its benefits, a Name's explanation. */
export type PendingType = 'tafsir' | 'hadith-sharh' | 'hadith-benefits' | 'names-sharh'
/** The four, all explanations: never an ayah or a hadith's own words (add-on 0072-add242 §2.5, add243 §5.4). */
export const PENDING_TYPES: readonly PendingType[] = ['tafsir', 'hadith-sharh', 'hadith-benefits', 'names-sharh']

/** The smallest touch target of the button, in CSS pixels (pending.css holds it; the test reads both). */
export const MIN_TARGET_PX = 44

/** The mail's subject: the app, the language whose translation is missing, the type and the id, plain ASCII so every
 *  mail app keeps it («Muslim · ur · tafsir · 2:255»). */
export const mailSubject = (lang: string, type: PendingType, id: string) => `Muslim · ${lang} · ${type} · ${id}`

/** The `mailto:` link the button opens: the support address, the subject, and the body's one line in the reader's
 *  interface language followed by an empty line for the question. Encoded by RFC 6068 (spaces as %20, never «+»). */
export function mailtoHref(lang: string, type: PendingType, id: string, bodyLine: string): string {
  const enc = (s: string) => encodeURIComponent(s)
  return `mailto:${SUPPORT_EMAIL}?subject=${enc(mailSubject(lang, type, id))}&body=${enc(`${bodyLine}\n\n`)}`
}

/** The ayah's id in the subject: `quran:2:255` → `2:255`. */
export const ayahRef = (id: string) => id.replace(/^quran:/, '')

/** The ayah panel (ReviewedBox's place): outside Arabic, once every source has answered, nothing in the reader's
 *  language in the tafsir's place (al-Mukhtasar, al-Saʿdi, the footnotes, the reviewed al-Muyassar), and no world
 *  language that can ask for its own (AnyText). */
export const tafsirStandsIn = (p: { lang: string; resolved: boolean; shown: number; paidWorld: boolean }) => p.lang !== 'ar' && p.resolved && p.shown === 0 && !p.paidWorld

/** A hadith's explanation or benefits: outside Arabic, the page shows HadeethEnc's Arabic (the language row has none),
 *  and once the reviewed «معناه» file has answered it has no row for this part. */
export const hadithStandsIn = (p: { content: string; arabicShown: boolean; resolved: boolean; translated: boolean }) => p.content !== 'ar' && p.arabicShown && p.resolved && !p.translated

/** A part of a Name's quoted readings: outside Arabic, once the language's file is known, one of its own sentences (a
 *  scholar's words or a plain sentence; not the ayah and hadith references) has no translation; and no world language
 *  that can ask for its own (AnyRich). */
export function namesPartStandsIn(p: { lang: string; ready: boolean; paidWorld: boolean; kinds: string[]; translated: (i: number) => boolean }): boolean {
  if (p.lang === 'ar' || !p.ready || p.paidWorld) return false
  return p.kinds.some((k, i) => (k === 'quote' || k === 'simple') && !p.translated(i))
}

/** The question «ما فهمت؟» drafts in the question box (add-on 0072-add243 §1, add242 §3), in the interface language. */
export function askDraft(s: { draftTafsir: string; draftHadithSharh: string; draftHadithBenefits: string; draftNamesSharh: string }, type: PendingType, ref: string): string {
  const t = { tafsir: s.draftTafsir, 'hadith-sharh': s.draftHadithSharh, 'hadith-benefits': s.draftHadithBenefits, 'names-sharh': s.draftNamesSharh }[type]
  return t.replace('{ref}', ref)
}

/** The event the app listens to (App.tsx, `muslim:ask-draft`): the home page opens with the text in the question box,
 *  for the reader to read and send; nothing is asked by itself. */
export const ASK_DRAFT_EVENT = 'muslim:ask-draft'
