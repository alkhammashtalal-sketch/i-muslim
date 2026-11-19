// Method 2 wired (CLAUDE.md §1 the first rule, «الطريقة 2»; add-on 0072-add163 §ب): the grade and takhrij lines and the
// salaf card in the reader's language, from data/method2/web/<lang>.json (scripts/translate/build-web.mjs): only the
// rows the independent review passed, so a language still in draft has no file and keeps today's display.
// Human first (CLAUDE.md §1 rule 1): a field HadeethEnc's row gives in the language is shown as it is; our marked line
// only where it does not. The Arabic grade and takhrij stay as they are, verbatim, always (§3.10): this is the line
// beside them, marked «ترجمة آلية». Pure, so the unit tests read what the screens show
// (worker/test/method2-wired-0072-add163.test.ts).

/** One language's file. */
export type Method2File = {
  lang: string
  /** The interface's «ترجمة آلية» in the language (its `badgeMT`), for a text no component draws (a notification). */
  mark?: string | null
  /** The Arabic grade, trimmed, as the app shows it → its marked translation. */
  grade: Record<string, string>
  /** The Arabic takhrij, trimmed → its marked translation. */
  takhrij: Record<string, string>
  salaf: Method2Salaf | null
}
/** `proof` («ثبوت الإسناد») may be missing where the review did not pass it (add-on 0072-add181 §5, the eight drafts): the
 *  card then shows no proof link in that language. */
export type Method2Salaf = { labels: { title: string; shamela: string; proof?: string; explain: string }; cards: Record<string, Method2SalafCard> }
/** A salaf card in the language: its saying (`human`: HadeethEnc's own words, with their source), and the card's lines. */
export type Method2SalafCard = { text: string; human?: { source: 'hadeethenc'; hadith: string; url: string }; topic?: string; sayer?: string; source?: string; explain?: string }

type Field = string | null | undefined
const shown = (v: Field): v is string => typeof v === 'string' && v.trim() !== ''

/** The marked translation of an Arabic grade or takhrij, or null (none reviewed, or Arabic). */
export function m2Line(file: Method2File | null | undefined, field: 'grade' | 'takhrij', ar: Field): string | null {
  if (!file || !shown(ar)) return null
  const t = file[field][ar.trim()]
  return typeof t === 'string' && t.trim() ? t : null
}

/** What stands beside the Arabic grade and takhrij in the reader's language: each part HadeethEnc's (human) where its
 *  row gives it and it is not the Arabic again, else the reviewed method 2 line (machine), else nothing; null when
 *  there is nothing. `human`: the language row the screen shows, or null. */
export type LineBeside = { lang: string; grade: string | null; attribution: string | null; machine: { grade: boolean; attribution: boolean } }
export function lineBeside(ar: { grade: Field; attribution: Field }, human: { lang: string; grade?: Field; attribution?: Field } | null | undefined, file: Method2File | null | undefined, lang: string): LineBeside | null {
  if (lang === 'ar') return null
  const humanOf = (a: Field, t: Field) => (shown(a) && shown(t) && t.trim() !== a.trim() ? t : null)
  const hg = human && human.lang === lang ? humanOf(ar.grade, human.grade) : null
  const ha = human && human.lang === lang ? humanOf(ar.attribution, human.attribution) : null
  const mg = hg ? null : m2Line(file?.lang === lang ? file : null, 'grade', ar.grade)
  const ma = ha ? null : m2Line(file?.lang === lang ? file : null, 'takhrij', ar.attribution)
  const grade = hg ?? mg
  const attribution = ha ?? ma
  if (!grade && !attribution) return null
  return { lang, grade, attribution, machine: { grade: !!mg, attribution: !!ma } }
}
export const anyMachine = (l: LineBeside | null | undefined) => !!l && (l.machine.grade || l.machine.attribution)

/** The salaf card in the language, or null (not wired there): its labels and the card's lines it has. */
export function salafIn(file: Method2File | null | undefined, lang: string, n: number): { labels: Method2Salaf['labels']; card: Method2SalafCard | null } | null {
  if (lang === 'ar' || !file || file.lang !== lang || !file.salaf) return null
  return { labels: file.salaf.labels, card: file.salaf.cards[String(n)] ?? null }
}
