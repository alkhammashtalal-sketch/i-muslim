// Add-on 0072-add279 §4 and §2 (Talal 3 Dec 10:46: «أريد أن يكون فضل الذكر مكتوبًا بالعناية والوضوح نفسيهما اللذين
// يُكتب بهما نص الذكر»; «يعرف متى يقوله، وكيف يقوله، ولماذا يقوله»): under each dhikr of the lists, its virtue, and at
// the head of each list, when it is said. Every word of the sources is theirs (data/adhkar-virtues.json,
// data/adhkar-times.json, built by scripts/daily/adhkar279-build.mjs): the reward in its hadith's own words, its
// conditions (the count and the time, the dhikr's own data), and HadeethEnc's explanation; where its hadith names no
// reward, the agreed line and the general proof. Outside Arabic, HadeethEnc's own row in the reader's language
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
import type { AdhkarItem, AdhkarPart } from './adhkar-model'
import { VIRTUE_TEXT } from './strings-virtue'
import './virtue.css'

type Words = { id: string; words: string[]; grade: string; attribution: string; url: string; version?: string | null }
export type Virtue = {
  id: string
  kind: 'stated' | 'other' | 'none'
  /** HadeethEnc's release of the row (its terms: the source with its version) */
  version?: string | null
  /** review-1: its own words carry the time (5503), so no «الوقت» line */
  noWhen?: boolean
  words?: string[]
  other?: Words
  explain?: { field: 'hints' | 'explanation'; index: number; text: string }
}
type Say = { source: 'binbaz' | 'hadeethenc'; fatwa?: number; seriesKind?: number; version?: string; hadith?: string; field?: string; index?: number; cut?: boolean; url: string; text: string[] }
type TimesDoc = { status: string; lists: Partial<Record<AdhkarPart, { differ?: boolean; say: Say[] }>> }
type VirtuesDoc = { status: string; general: Words; virtues: Virtue[] }
export type NotesFile = { lang: string; rows: Record<string, { text: string; version: string | null }> }

const V = virtuesDoc as unknown as VirtuesDoc
const T = timesDoc as unknown as TimesDoc
const preview = () => !!(globalThis as { __adhkar279Preview?: boolean }).__adhkar279Preview
export const virtuesShown = () => V.status === 'reviewed' || preview()
export const timesShown = () => T.status === 'reviewed' || preview()
export const virtueOf = (id: string): Virtue | null => V.virtues.find((v) => v.id === id) ?? null
export const GENERAL = V.general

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
function Sourced({ ar, k, notes, link }: { ar: string; k: string | null; notes: NotesFile | null; link?: string }) {
  const { lang } = useTools()
  const s = VIRTUE_TEXT[lang]
  const { content } = useI18n()
  const row = k && notes ? notes.rows[k] : null
  if (lang === 'ar' || content === 'ar') return <p className="txt" lang="ar" dir="rtl">{ar}</p>
  // the Arabic always, the language's row under it (review-1: a row can differ from its Arabic; CLAUDE.md §4)
  if (row)
    return (
      <>
        <p className="txt" lang="ar" dir="rtl">
          {ar}
        </p>
        <p className="txt tr" lang={notes!.lang} dir={contentDir(notes!.lang)}>
          {row.text}
        </p>
      </>
    )
  return (
    <>
      <p className="txt" lang="ar" dir="rtl">
        {ar}
      </p>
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
  const { s, num } = useTools()
  return (
    <>
      <p className="dhikr-virtue-words" lang="ar" dir="rtl">
        «{w.join(' … ')}»
      </p>
      <p className="src">
        <a href={url} target="_blank" rel="noopener noreferrer">
          {fill(s.hadithNo, { n: num(Number(n)) })}
        </a>
        {grade && (
          <span lang="ar" dir="rtl">
            {' · '}
            {grade}
            {attribution ? ` · ${attribution}` : ''}
          </span>
        )}
        {version && <span dir="ltr">{` · ${version}`}</span>}
      </p>
    </>
  )
}

/** «فضله» under a dhikr of the lists. */
export function VirtueBlock({ h, part, notes }: { h: AdhkarItem; part: AdhkarPart; notes: NotesFile | null }) {
  const { s: t, num, lang } = useTools()
  const s = { ...t, ...VIRTUE_TEXT[lang] }
  const v = virtuesShown() ? virtueOf(h.id) : null
  if (!v) return null
  const n = h.count?.n
  const times = n ? (s.times[n] ?? fill(s.times.n, { n: num(n) })) : ''
  const when = s.timeName[part]
  const hdeLink = hadeethEncUrl(h.id, lang)
  return (
    <div className="dhikr-virtue" data-testid={`virtue-${h.id}`}>
      <p className="lbl">{s.virtueLabel}</p>
      {v.kind === 'stated' && <Quote w={v.words!} n={h.id} url={hdeLink} version={v.version} />}
      {v.kind === 'other' && v.other && (
        <>
          <p className="none">{s.virtueOther}</p>
          <Quote w={v.other.words} n={v.other.id} grade={v.other.grade} attribution={v.other.attribution} url={hadeethEncUrl(v.other.id, lang)} version={v.other.version} />
          {lang !== 'ar' && <Sourced ar={v.other.words.join(' … ')} k={`${v.other.id}:text`} notes={notes} />}
        </>
      )}
      {v.kind === 'none' && (
        <>
          <p className="dhikr-virtue-none">{s.virtueNone}</p>
          <Quote w={GENERAL.words} n={GENERAL.id} grade={GENERAL.grade} attribution={GENERAL.attribution} url={hadeethEncUrl(GENERAL.id, lang)} version={GENERAL.version} />
          {lang !== 'ar' && <Sourced ar={GENERAL.words.join(' … ')} k={`${GENERAL.id}:text`} notes={notes} />}
        </>
      )}
      {/* review-1: the time is the condition of a reward its own hadith states, when its words do not say it (5503);
          not under another hadith's (65260 ← 6260) */}
      {v.kind === 'stated' && (!!n || !v.noWhen) && (
        <p className="dhikr-virtue-cond" data-testid={`virtue-cond-${h.id}`}>
          {n ? <span>{fill(s.virtueCount, { times })}</span> : null}
          {!v.noWhen && <span>{fill(s.virtueWhen, { when })}</span>}
        </p>
      )}
      {v.explain && (
        <div className="dhikr-virtue-explain">
          <p className="lbl">{s.explainLabel}</p>
          <Sourced ar={v.explain.text} k={`${v.id}:${v.explain.field}:${v.explain.index}`} notes={notes} link={hdeLink} />
        </div>
      )}
    </div>
  )
}

/** «متى تقال» at the head of a list: the sources' words on its time, each with its link; where they differ, said. */
export function TimesPanel({ part, notes }: { part: AdhkarPart; notes: NotesFile | null }) {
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
                  : fill(s.timesHde, { n: num(Number(x.hadith)) })}
              </a>
              {x.version && <span dir="ltr">{` · ${x.version}`}</span>}
            </p>
          </li>
        ))}
      </ul>
    </details>
  )
}
