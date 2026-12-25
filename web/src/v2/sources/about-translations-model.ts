// What «عن الترجمات» states for one content language (add-on 0072-add160 §ج5), as plain rows: the page draws them
// (AboutTranslations.tsx) and worker/test/about-translations-0072-add160.test.ts checks them for every language. Every
// fact is the data's (TranslationsSummary, from scripts/i18n/about-translations-build.mjs) or the registry's
// (data/sources.json: the sources' names, publishers and sites; shared/langs.ts: whether the interface was reviewed).
import type { Lang } from '../../../../shared/api'
import { langEntry } from '../../../../shared/langs'
import type { Strings } from '../../i18n/en'
import { fmt } from '../../quran/format'
import { quranEncUrl } from '../../quran/meaning-credit'
import { versionText } from '../update/version-text'
import type { AboutTrStrings } from './about-translations-strings'
import type { AuditCounts, AuditGroup, TranslationsSummary } from './about-translations-data'
import { sourceById, text, type Source } from './registry'

export const GROUP_ORDER: AuditGroup[] = ['meaning', 'wbw', 'tafsir', 'hadithText', 'hadithMore', 'adhkar', 'names', 'salaf', 'lessons', 'fasting', 'fatwas', 'ask', 'cards', 'extras']
export const groupLabel = (s: AboutTrStrings, g: AuditGroup) => (g === 'meaning' ? s.meaning : g === 'wbw' ? s.wbw : g === 'tafsir' ? s.tafsir : s.g[g])

export type Row = {
  kind: 'human' | 'machine'
  /** what the row is about: 'meaning', 'mukhtasar', 'footnotes', 'ibn-kathir', 'saadi', 'hadeethenc', 'qul', 'interface',
   *  'muyassar', or an audit group */
  id: string
  name: string
  by?: string | null
  link?: { href: string; label: string; source: string } | null
  note?: string | null
  count?: string | null
}
export type BarrierField = 'arabicOnly' | 'englishOnly' | 'absent'
export type Model = { human: Row[]; machine: Row[]; barrier: { field: BarrierField; rows: { group: AuditGroup; n: number }[] }[] | null }

const src = (id: string) => sourceById(id) as Source

/** The page's rows for `content` (the language of the translations) read in `lang` (the interface): `c` is the
 *  content language's summary, `l` the interface language's (its reviewed al-Muyassar translation is the interface
 *  language's, ReviewedBox). `num` writes a number in the interface's digits. */
export function aboutModel(o: { c: TranslationsSummary | null; l: TranslationsSummary | null; lang: Lang; content: string; s: AboutTrStrings; t: Pick<Strings, 'versionLine' | 'reviewedTitle'>; num: (n: number) => string }): Model {
  const { c, l, lang, content, s, t, num } = o
  const reviewed = !!langEntry(lang)?.reviewed
  const versionLabel = (v: string) => fmt(t.versionLine, { v: versionText(v, lang) })
  const qe = (key: string, version?: string) => ({ href: quranEncUrl(key, lang), label: version ? `${text(src('quranenc').name, lang)} · ${versionLabel(version)}` : text(src('quranenc').name, lang), source: 'quranenc' })
  const site = (id: string, label: string) => ({ href: src(id).site!, label, source: id })

  // Translated by people: the sources' own translations in the content language, as data/sources.json names them.
  const human: Row[] = []
  if (c && content !== 'ar') {
    const m = c.meaning
    if (m.source === 'quranenc') human.push({ kind: 'human', id: 'meaning', name: s.meaning, by: m.translator, link: qe(m.key, m.version) })
    else if (m.source === 'ksu') human.push({ kind: 'human', id: 'meaning', name: s.meaning, by: m.translator, link: site('ksu', text(src('ksu').published, lang)) })
    const tf = c.tafsir
    if (tf?.source === 'mukhtasar')
      human.push({ kind: 'human', id: 'mukhtasar', name: text(src('mukhtasar').name, lang), by: text(src('mukhtasar').prepared, lang), link: qe(tf.key), count: fmt(s.ayatN, { n: num(tf.ayat) }) })
    else if (tf?.source === 'footnotes' && m.source === 'quranenc')
      human.push({ kind: 'human', id: 'footnotes', name: s.footnotes, by: m.translator, link: qe(m.key, m.version), count: fmt(s.ayatN, { n: num(tf.ayat) }) })
    else if (tf?.source === 'ibn-kathir-en') human.push({ kind: 'human', id: 'ibn-kathir', name: s.tafsirEn, link: site('qf', text(src('qf').name, lang)), count: fmt(s.ayatN, { n: num(tf.ayat) }) })
    // al-Saʿdi in the language (decision 10): its name and publisher as data/sources.json gives them (saadi-tr)
    if (c.saadi) human.push({ kind: 'human', id: 'saadi', name: text(src('saadi-tr').name, lang), by: text(src('saadi-tr').published, lang), link: qe(c.saadi.key, c.saadi.version), count: fmt(s.ayatN, { n: num(c.saadi.ayat) }) })
    if (c.hadith) {
      const h = src('hadeethenc')
      human.push({ kind: 'human', id: 'hadeethenc', name: s.hadith, link: site('hadeethenc', c.hadith.version ? `${text(h.name, lang)} · ${versionLabel(c.hadith.version)}` : text(h.name, lang)), count: fmt(s.hadithN, { n: num(c.hadith.rows) }) })
    }
    if (c.wbw === 'qul') human.push({ kind: 'human', id: 'qul', name: s.wbw, link: site('qul', text(src('qul').name, lang)) })
    else if (c.wbw === 'qf') human.push({ kind: 'human', id: 'qf-wbw', name: s.wbw, link: site('qf', text(src('qf').name, lang)) })
  }
  // The English interface was reviewed by people; the Arabic one is the original.
  if (reviewed && lang !== 'ar') human.push({ kind: 'human', id: 'interface', name: s.interface, note: s.interfaceReviewed })

  // Translated by machine, and said so.
  const machine: Row[] = []
  if (!reviewed) machine.push({ kind: 'machine', id: 'interface', name: s.interface, note: s.interfaceMt })
  // the reviewed machine translation of al-Muyassar (command 21), in the tafsir's place where there is no al-Mukhtasar
  if (c && c.tafsir?.source !== 'mukhtasar' && l?.muyassarMt) machine.push({ kind: 'machine', id: 'muyassar', name: t.reviewedTitle, count: fmt(s.ayatN, { n: num(l.muyassarMt) }) })
  if (c?.audit)
    for (const g of GROUP_ORDER) {
      const a = c.audit[g]
      // the notifications' and widgets' labels are interface strings, said with the interface's row; and a hadith's
      // text is never machine translated (CLAUDE.md §1): the audit's «machine» there is a text understood from its
      // translated explanation («معناه», decisions-1.3 #82), which is listed with the explanations (hadithMore)
      if (a?.machine && g !== 'extras' && g !== 'hadithText') machine.push({ kind: 'machine', id: g, name: groupLabel(s, g), count: fmt(s.textsN, { n: num(a.machine) }) })
    }

  // Not yet in the reader's language: the audit's barriers, and what is not shown at all. null: not measured.
  const of = (field: keyof AuditCounts) => GROUP_ORDER.flatMap((g) => (c?.audit?.[g]?.[field] ? [{ group: g, n: c.audit[g]![field] }] : []))
  const barrier = c?.audit ? (['arabicOnly', 'englishOnly', 'absent'] as const).map((field) => ({ field, rows: of(field) })).filter((x) => x.rows.length) : null
  return { human, machine, barrier }
}
