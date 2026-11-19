// The lessons' own words in the reader's language (add-on 0072-add157 §7): the wudu and prayer lessons were written in
// Arabic and English; in every other interface language the page keeps its English structure (each hadith in Arabic
// with HadeethEnc's English as published, by the reviewed slices of ../texts.js) and shows its own words — titles,
// «what to do», topics, notes, frame words — from web/src/lessons/tr/<code>.json, the translation of
// web/src/lessons/tr/source.json (scripts/i18n/lesson-source.mjs) by its keys. A line the language's file lacks stays
// English (the gate, scripts/i18n/complete.ts, keeps a built language's file complete). Nothing here is a hadith or
// an ayah: those come from their sources by id.
// Loaded with the lesson's own chunk, one language's file at a time.
import { langEntry } from '../../../shared/langs'
import { worldLang } from '../../../shared/world-langs'
import { overlayLang, packTable } from '../i18n/pack-core'
import SOURCE from './tr/source.json'

export type LessonTr = {
  /** the reader's language */
  lang: string
  dir: 'rtl' | 'ltr'
  /** an English line of the lesson in the reader's language (the English where the file lacks it) */
  t: (en: string) => string
  /** a template of source.json ('Step {n} of {total}') in the reader's language, filled */
  fill: (en: string, v: Record<string, string | number>) => string
  /** the line under the translated lesson (source.json's note) */
  note: string
  /** every { ar, en } text inside a lesson's data, its English replaced in place; the object itself returned */
  data: <D>(d: D) => D
  /** T.en of a lesson.js with its strings in the reader's language, and its functions as `fns` gives them */
  applyT: (en: Record<string, unknown>, fns: Record<string, (...a: never[]) => string>) => void
}

type Row = { k: string; en: string; ar: string; ids: string[] }
const ROWS = (SOURCE as { rows: Row[] }).rows
const KEY = new Map(ROWS.map((r) => [r.en, r.k]))
const NOTE_EN = ROWS.find((r) => r.ids[0] === 'template' && r.en.startsWith('This lesson’s own words'))?.en ?? ''

const FILES = import.meta.glob<Record<string, string>>('./tr/[a-z][a-z].json', { import: 'default' })

const fillIn = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m))

/** The language's file as a LessonTr (no file: null). */
export function makeLessonTr(lang: string, file: Record<string, string>): LessonTr {
  const t = (en: string) => {
    const k = KEY.get(en)
    const v = k ? file[k] : undefined
    return typeof v === 'string' && v.trim() ? v : en
  }
  const walk = (o: unknown): void => {
    if (Array.isArray(o)) return o.forEach(walk)
    if (!o || typeof o !== 'object') return
    const x = o as Record<string, unknown>
    if (typeof x.ar === 'string' && typeof x.en === 'string') x.en = t(x.en)
    for (const [k, v] of Object.entries(x)) if (k !== 'ar' && k !== 'en' && v && typeof v === 'object') walk(v)
  }
  const tr: LessonTr = {
    lang,
    dir: langEntry(lang)?.dir ?? worldLang(lang)?.dir ?? 'ltr',
    t,
    fill: (en, v) => fillIn(t(en), v),
    note: t(NOTE_EN),
    data: (d) => {
      walk(d)
      return d
    },
    applyT: (en, fns) => {
      const sub = (v: unknown): unknown => (typeof v === 'string' ? t(v) : Array.isArray(v) ? v.map(sub) : v && typeof v === 'object' && typeof v !== 'function' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sub(x)])) : v)
      for (const [k, v] of Object.entries(en)) {
        if (typeof v === 'function') {
          if (fns[k]) en[k] = fns[k]
        } else if (k !== 'dir') en[k] = sub(v)
      }
      en.dir = tr.dir
    },
  }
  return tr
}

/** The reader's language's lesson words, or null (Arabic and English, or no file yet). A world language of the
 *  any-language layer (its interface on English's, web/src/anylang/overlay.ts): its pack's lesson lines, translated by
 *  method 2 with the rest of its interface (scripts/anylang/ui-source-lib.ts), English where a line has not arrived. */
export async function loadLessonTr(lang: string): Promise<LessonTr | null> {
  const world = lang === 'en' ? overlayLang() : null
  if (world) {
    return makeLessonTr(world, packTable(world, 'web/src/lessons/tr/source.json') ?? {})
  }
  if (lang === 'ar' || lang === 'en') return null
  const f = FILES[`./tr/${lang}.json`]
  if (!f) return null
  try {
    return makeLessonTr(lang, await f())
  } catch {
    return null
  }
}
