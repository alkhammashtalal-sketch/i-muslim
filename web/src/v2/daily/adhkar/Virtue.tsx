// Add-on 0072-add279 §4 and §2 (Talal 3 Dec 10:46: «أريد أن يكون فضل الذكر مكتوبًا بالعناية والوضوح نفسيهما اللذين
// يُكتب بهما نص الذكر»; «يعرف متى يقوله، وكيف يقوله، ولماذا يقوله»): under each dhikr of the lists, its virtue, and at
// the head of each list, when it is said. Every word of the sources is theirs (data/adhkar-virtues.json,
// data/adhkar-times.json, built by scripts/daily/adhkar279-build.mjs): the reward in its hadith's own words, its
// conditions (the count and the time, the dhikr's own data), and HadeethEnc's explanation; where its hadith names no
// reward, the agreed line and the general proof (not in build 44: NONE_VIRTUE_SHOWN). Outside Arabic, HadeethEnc's own row in the reader's language
// (data/adhkar-notes/<code>.json, one chunk per language, read when it is the reader's), else the line that none is
// approved yet and a link to the explanation in the reader's language on HadeethEnc. Shown once the coordinator has
// written «reviewed» on each file after the independent review (add279 §6); a test may preview it.
import { useEffect, useState } from 'react'
import virtuesDoc from '../../../../../data/adhkar-virtues.json'
import timesDoc from '../../../../../data/adhkar-times.json'
import { useI18n } from '../../../i18n'
import { contentDir } from '../../lang/served'
import { fill } from '../format'
import { useTools } from '../ToolParts'
import { hadeethEncUrl } from '../hadith-client'
import { numFmt } from '../../../quran/format'
import type { AdhkarItem, AdhkarPart } from './adhkar-model'
/** A list of the page (adhkar-model.ts PARTS) or, batch 2, a situation of «أذكار المواقف» with its time («النوم»، «الاستيقاظ»). */
export type TimeKey = AdhkarPart | 'sleep' | 'waking'
import { VIRTUE_TEXT } from './strings-virtue'
import './virtue.css'

type Words = { id: string; words: string[]; grade: string; attribution: string; url: string; version?: string | null }
export type Virtue = {
  id: string
  /** batch 2: the entry of this hadith's dhikr in one situation (65913 on waking) */
  at?: string
  /** batch 3 (the categories' hadiths): shown once the coordinator writes `batch3Status` «reviewed» */
  batch?: number
  kind: 'stated' | 'other' | 'none'
  /** HadeethEnc's release of the row (its terms: the source with its version) */
  version?: string | null
  /** review-1: its own words carry the time (5503), so no «الوقت» line */
  noWhen?: boolean
  /** review-2: its own time, from its words (6274 «في ليلة»), never the place's */
  when?: TimeKey
  /** review-2: a further hint of the same hadith under it (6076's time) */
  more?: { field: 'hints' | 'explanation'; index: number; text: string }[]
  words?: string[]
  other?: Words
  explain?: { from?: string; field: 'hints' | 'explanation'; index: number; text: string }
}
type Say = { source: 'binbaz' | 'binothaimeen' | 'hadeethenc'; fatwa?: number; seriesKind?: number; version?: string; hadith?: string; field?: string; index?: number; cut?: boolean; url: string; text: string[] }
type TimesDoc = { status: string; lists: Partial<Record<TimeKey, { differ?: boolean; say: Say[] }>> }
type VirtuesDoc = { status: string; batch3Status?: string; general: Words; virtues: Virtue[] }
export type NotesFile = { lang: string; rows: Record<string, { text: string; version: string | null }> }

const V = virtuesDoc as unknown as VirtuesDoc
const T = timesDoc as unknown as TimesDoc
const preview = () => !!(globalThis as { __adhkar279Preview?: boolean }).__adhkar279Preview
export const virtuesShown = () => V.status === 'reviewed' || preview()
export const timesShown = () => T.status === 'reviewed' || preview()
/** The dhikr's entry: its own in the situation where it has one (`at`), else its hadith's. */
/** Batch 3 (add279 §4, the categories' hadiths, and «فضله» under them): after its own review, apart from batches 1–2. */
export const batch3Shown = () => V.batch3Status === 'reviewed' || preview()
const live = (v: Virtue) => !v.batch || batch3Shown()
export const virtueOf = (id: string, at?: string | null): Virtue | null =>
  (at ? V.virtues.find((v) => v.id === id && v.at === at && live(v)) : undefined) ?? V.virtues.find((v) => v.id === id && !v.at && live(v)) ?? null
export const timesOf = (k: string) => (timesShown() ? (T.lists[k as TimeKey] ?? null) : null)
const TIME_NAMES = new Set<string>(['morning', 'evening', 'night', 'sleep', 'waking'])
export const GENERAL = V.general
/** Build 44 (QUEUE A3ب, the coordinator's recommendation 5, approved by Talal 12 Dec 18:00): the line «لم يثبت له فضل خاص»
 *  says more than was checked, the hadith's own words alone (r140/adhkar-batch3b-review.md §5), so where a dhikr's hadith
 *  names no reward (`kind: 'none'`) nothing is said of its virtue: no «فضله», no line, and no general proof (4177), which
 *  without its line would read as this dhikr's own reward. Its encyclopedia explanation stays under its own label. The
 *  strings stay: 1.4.0 (ramadan-148) shows the reworded line «لم يُذكر له في هذا الحديث فضلٌ خاص»; on the forward merge
 *  (QUEUE B5ج) this is true there, or goes. */
export const NONE_VIRTUE_SHOWN = false

const FILES = import.meta.glob<NotesFile>('../../../../../data/adhkar-notes/*.json', { import: 'default' })
const LOADED = new Map<string, NotesFile | null>()
/** The reader's content language's file, once read (null: Arabic, or a language HadeethEnc has none of these in). */
export function useNotes(): NotesFile | null {
  const { content } = useI18n()
  const [, set] = useState(0)
  useEffect(() => {
    if (LOADED.has(content)) return
    const f = content === 'ar' ? undefined : FILES[`../../../../../data/adhkar-notes/${content}.json`]
    if (!f) {
      LOADED.set(content, null)
      return
    }
    let alive = true
    f().then(
      (v) => (LOADED.set(content, v), alive && set((n) => n + 1)),
      () => undefined, // the chunk could not be read: Arabic and the line «no approved translation» this time
    )
    return () => {
      alive = false
    }
  }, [content])
  return LOADED.get(content) ?? null
}

/** A text of the sources, Arabic in Arabic; outside it, HadeethEnc's row in the reader's language or the line that
 *  there is none yet (with the Arabic, which stays, CLAUDE.md §4), and a link to the explanation in that language. */
/** HadeethEnc's release as its terms ask, in the reader's words and digits only («الإصدار ١٫٧٫٠»; review-2: no Latin letter
 *  in an Arabic line). 3b fix verification: each digit group in the reader's digits by the same function as the
 *  hadith's number beside it (`numFmt`, the `num` of useTools), so «الحديث ٦٥٩٢٨» and its version never mix digits. */
export const versionText = (version: string, lang: keyof typeof VIRTUE_TEXT) => {
  const num = numFmt(lang)
  const v = version.replace(/^v/i, '').replace(/\d+/g, (d) => num(Number(d)))
  // QUEUE B4: its points as the update screen and the Mushaf's source line write them, the Arabic decimal separator
  // where the digits are Arabic-Indic or Persian («الإصدار ١٫٧٫٠», «ورژن ۱٫۷٫۰»), a full stop elsewhere.
  return fill(VIRTUE_TEXT[lang].versionLabel, { v: /[\u0660-\u0669\u06F0-\u06F9]/.test(v) ? v.replace(/\./g, '\u066B') : v })
}

/** review-2: the time line of a reward: its own (`when`), else none where its words say it (`noWhen`), else the place's. */
export function whenOf(v: Pick<Virtue, 'when' | 'noWhen'>, place: string | null): string | null {
  if (v.noWhen) return null
  return v.when ?? place
}

function Sourced({ ar, k, notes, link, withAr = true }: { ar: string; k: string | null; notes: NotesFile | null; link?: string; withAr?: boolean }) {
  const { lang } = useTools()
  const s = VIRTUE_TEXT[lang]
  const { content } = useI18n()
  const row = k && notes ? notes.rows[k] : null
  if (lang === 'ar' || content === 'ar') return <p className="txt" lang="ar" dir="rtl">{ar}</p>
  // the Arabic always, the language's row under it (review-1: a row can differ from its Arabic; CLAUDE.md §4)
  if (row)
    return (
      <>
        {/* review-2: not again where the quote above already shows it */}
        {withAr && (
          <p className="txt" lang="ar" dir="rtl">
            {ar}
          </p>
        )}
        <p className="txt tr" lang={notes!.lang} dir={contentDir(notes!.lang)}>
          {row.text}
        </p>
      </>
    )
  return (
    <>
      {withAr && (
        <p className="txt" lang="ar" dir="rtl">
          {ar}
        </p>
      )}
      <p className="none">{s.noApprovedText}</p>
      {link && (
        <p className="src">
          <a href={link} target="_blank" rel="noopener noreferrer">
            {s.explainInLang}
          </a>
        </p>
      )}
    </>
  )
}

/** The hadith's words in a quote, its source line under them. */
function Quote({ w, n, grade, attribution, url, version }: { w: string[]; n: string; grade?: string; attribution?: string; url: string; version?: string | null }) {
  const { s, num, lang } = useTools()
  return (
    <>
      <p className="dhikr-virtue-words" lang="ar" dir="rtl">
        «{w.join(' … ')}»
      </p>
      <p className="src">
        <a href={url} target="_blank" rel="noopener noreferrer">
          {fill(s.hadithNo, { n: num(Number(n)) })}
        </a>
        {/* the separators outside the Arabic, which is isolated: in a left-to-right line «Hadith 65910 · صحيح · رواه مسلم ·
            Version 1.7.0», never a separator carried to the far end of the Arabic run (fix verification, 10 Dec 2026) */}
        {grade && (
          <>
            {' · '}
            <bdi lang="ar" dir="rtl">
              {grade}
              {attribution ? ` · ${attribution}` : ''}
            </bdi>
          </>
        )}
        {version && (
          <>
            {' · '}
            <span className="ver">{versionText(version, lang)}</span>
          </>
        )}
      </p>
    </>
  )
}

/** «فضله» under a dhikr of the lists. */
export function VirtueBlock({ h, part, notes }: { h: AdhkarItem; part: AdhkarPart; notes: NotesFile | null }) {
  return <DhikrVirtue id={h.id} count={h.count?.n ?? null} when={part} notes={notes} />
}

/** «فضله» of any dhikr by its hadith (the lists, and «أذكار المواقف» in batch 2): `at` its situation, `count` the number
 *  its hadith states, `when` the list or situation whose time is its condition. */
export function DhikrVirtue({ id, at = null, count, when: whenKey, notes }: { id: string; at?: string | null; count: number | null; when: string | null; notes: NotesFile | null }) {
  const { s: t, num, lang } = useTools()
  const s = { ...t, ...VIRTUE_TEXT[lang] }
  const v = virtuesShown() ? virtueOf(id, at) : null
  if (!v) return null
  // build 44: a hadith that names no reward, its explanation alone, or nothing (NONE_VIRTUE_SHOWN)
  const quiet = v.kind === 'none' && !NONE_VIRTUE_SHOWN
  if (quiet && !v.explain) return null
  const n = count
  const times = n ? (s.times[n] ?? fill(s.times.n, { n: num(n) })) : ''
  // review-2: a situation never overrides the reward's own time (whenOf)
  const wk = whenOf(v, whenKey)
  const when = wk && TIME_NAMES.has(wk) ? s.timeName[wk as TimeKey] : null
  const hdeLink = hadeethEncUrl(id, lang)
  return (
    <div className="dhikr-virtue" data-testid={`virtue-${id}`}>
      {!quiet && <p className="lbl">{s.virtueLabel}</p>}
      {v.kind === 'stated' && <Quote w={v.words!} n={id} url={hdeLink} version={v.version} />}
      {v.kind === 'other' && v.other && (
        <>
          <p className="none">{s.virtueOther}</p>
          <Quote w={v.other.words} n={v.other.id} grade={v.other.grade} attribution={v.other.attribution} url={hadeethEncUrl(v.other.id, lang)} version={v.other.version} />
          {lang !== 'ar' && <Sourced ar={v.other.words.join(' … ')} k={`${v.other.id}:text`} notes={notes} withAr={false} />}
        </>
      )}
      {v.kind === 'none' && !quiet && (
        <>
          <p className="dhikr-virtue-none">{s.virtueNone}</p>
          <Quote w={GENERAL.words} n={GENERAL.id} grade={GENERAL.grade} attribution={GENERAL.attribution} url={hadeethEncUrl(GENERAL.id, lang)} version={GENERAL.version} />
          {lang !== 'ar' && <Sourced ar={GENERAL.words.join(' … ')} k={`${GENERAL.id}:text`} notes={notes} withAr={false} />}
        </>
      )}
      {/* review-1: the time is the condition of a reward its own hadith states, when its words do not say it (5503);
          not under another hadith's (65260 ← 6260) */}
      {v.kind === 'stated' && (!!n || !!when) && (
        <p className="dhikr-virtue-cond" data-testid={`virtue-cond-${id}`}>
          {n ? <span>{fill(s.virtueCount, { times })}</span> : null}
          {when && <span>{fill(s.virtueWhen, { when })}</span>}
        </p>
      )}
      {v.explain && (
        <div className="dhikr-virtue-explain">
          <p className="lbl">{s.explainLabel}</p>
          <Sourced ar={v.explain.text} k={`${v.explain.from ?? v.id}:${v.explain.field}:${v.explain.index}`} notes={notes} link={hadeethEncUrl(v.explain.from ?? id, lang)} />
          {(v.more ?? []).map((m) => (
            <Sourced key={m.index} ar={m.text} k={`${v.id}:${m.field}:${m.index}`} notes={notes} link={hadeethEncUrl(id, lang)} />
          ))}
        </div>
      )}
    </div>
  )
}

/** «متى تقال» at the head of a list: the sources' words on its time, each with its link; where they differ, said. */
export function TimesPanel({ part, notes }: { part: TimeKey; notes: NotesFile | null }) {
  const { num, lang } = useTools()
  const s = VIRTUE_TEXT[lang]
  const list = timesShown() ? T.lists[part] : undefined
  if (!list) return null
  return (
    <details className="adhkar-times" data-testid={`times-${part}`}>
      <summary>{s.timesLabel}</summary>
      {list.differ && <p className="adhkar-times-differ">{s.timesDiffer}</p>}
      <ul>
        {list.say.map((x, i) => (
          <li key={i}>
            <Sourced ar={x.text.join(' … ')} k={x.source === 'hadeethenc' && !x.cut ? `${x.hadith}:${x.field}:${x.index}` : null} notes={notes} link={x.source === 'hadeethenc' ? hadeethEncUrl(x.hadith!, lang) : undefined} />
            <p className="src">
              <a href={x.source === 'hadeethenc' ? hadeethEncUrl(x.hadith!, lang) : x.url} target="_blank" rel="noopener noreferrer">
                {x.source === 'binbaz'
                  ? fill(s.timesBinbaz, { n: num(x.fatwa!), series: x.seriesKind === 3 ? s.binbazSeries.duroos : s.binbazSeries.noor })
                  : x.source === 'binothaimeen'
                    ? fill(s.timesUthaymeen, { n: num(x.fatwa!) })
                    : fill(s.timesHde, { n: num(Number(x.hadith)) })}
              </a>
              {x.version && (
                <>
                  {' · '}
                  <span className="ver">{versionText(x.version, lang)}</span>
                </>
              )}
            </p>
          </li>
        ))}
      </ul>
    </details>
  )
}
