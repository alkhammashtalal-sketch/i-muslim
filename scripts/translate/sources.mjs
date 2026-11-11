// Method 2 (CLAUDE.md §1; add-on 0072-add160 §أ2, §أ5): what the two sets are made of, read from our data as it is now.
//
// Set 1, the grade and takhrij lines: every distinct Arabic grade and takhrij string the app shows — the Arabic rows of
// data/processed/hadith.jsonl and hadith_weak.jsonl (the hadith page, the day cards, the adhkar, the lessons, the
// names), and the app's own files that carry them: data/mawaqif.json (أذكار المواقف), data/fasting-days.json (the
// fasting calendar), data/reminders.json and data/reminder-friday.json (the reminders). For each language, the hadiths
// whose HadeethEnc row already gives the grade or the takhrij in that language (a human translation, CLAUDE.md §1 rule
// 1) are recorded as such and not translated; the phrase is translated only for what is left.
//
// Set 2, the salaf card (data/salaf-daily.json, web/src/v2/daily/salaf): each card's topic, saying, «قال …» line,
// source line and quoted explanation, with the card's fixed labels.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { pathToFileURL } from 'node:url'

export const ROOT = path.resolve(import.meta.dirname, '../..')
export const P = (...x) => path.join(ROOT, ...x)
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

/** The 31 languages other than Arabic, in the registry's order (shared/langs.ts). */
export async function targetLangs() {
  const { LANG_REGISTRY } = await import(pathToFileURL(P('shared/langs.ts')).href)
  return LANG_REGISTRY.filter((l) => l.code !== 'ar').map((l) => ({ code: l.code, english: l.english, dir: l.dir, hadeethenc: l.hadeethenc, native: l.native }))
}

/** The languages written in the Arabic script: no Latin letter may stand in their output except a glossary's own. */
export const ARABIC_SCRIPT = new Set(['ur', 'fa', 'ps', 'ku'])

const ARABIC_ONLY = /^[\s؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿\d\p{P}\p{S}]*$/u
/** A language row's grade or takhrij is a human translation when it says something and is not the Arabic again: in a
 *  language not written in the Arabic script, it has letters of the language's own script; in one that is, it differs
 *  from the Arabic. */
export function isHumanField(lang, arValue, trValue) {
  const t = typeof trValue === 'string' ? trValue.trim() : ''
  if (!t) return false
  if (t === arValue.trim()) return false
  if (!ARABIC_SCRIPT.has(lang) && ARABIC_ONLY.test(t)) return false
  return true
}

async function* lines(file) {
  const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity })
  for await (const l of rl) if (l.trim()) yield JSON.parse(l)
}

/**
 * Reads the hadith rows: for each id, the Arabic grade and takhrij, and for each language whether its row (shown when
 * it has the hadith's text) gives each of them in the language.
 * @returns {{ ar: Map<string,{grade:string,attribution:string}>, human: Record<string,{grade:Set<string>,takhrij:Set<string>}> }}
 */
export async function readHadith(langs) {
  const ar = new Map()
  const rows = Object.fromEntries(langs.map((l) => [l, new Map()]))
  for (const f of ['data/processed/hadith.jsonl', 'data/processed/hadith_weak.jsonl']) {
    if (!fs.existsSync(P(f))) throw new Error(`${f} is not there (link data/processed from the main folder)`)
    for await (const r of lines(P(f))) {
      const id = String(r.id)
      if (r.lang === 'ar') ar.set(id, { grade: typeof r.grade === 'string' ? r.grade.trim() : '', attribution: typeof r.attribution === 'string' ? r.attribution.trim() : '' })
      else if (rows[r.lang] && typeof r.hadeeth === 'string' && r.hadeeth.trim()) rows[r.lang].set(id, { grade: r.grade, attribution: r.attribution })
    }
  }
  const human = {}
  for (const l of langs) {
    const h = { grade: new Set(), takhrij: new Set() }
    for (const [id, a] of ar) {
      const t = rows[l].get(id)
      if (!t) continue
      if (a.grade && isHumanField(l, a.grade, t.grade)) h.grade.add(id)
      if (a.attribution && isHumanField(l, a.attribution, t.attribution)) h.takhrij.add(id)
    }
    human[l] = h
  }
  return { ar, human, rows }
}

/** The app's own files that show a grade or a takhrij, each use with the hadith it belongs to when it has one. */
export function appUses() {
  const uses = [] // { field: 'grade'|'takhrij', ar, where, hadith|null }
  const mq = readJson(P('data/mawaqif.json'))
  for (const s of mq.situations)
    for (const st of s.stages)
      for (const it of st.items) {
        if (it.grade?.trim()) uses.push({ field: 'grade', ar: it.grade.trim(), where: 'mawaqif', hadith: String(it.hadith ?? ''), mawaqif: true })
        if (it.attribution?.trim()) uses.push({ field: 'takhrij', ar: it.attribution.trim(), where: 'mawaqif', hadith: String(it.hadith ?? ''), mawaqif: true })
      }
  const fast = readJson(P('data/fasting-days.json'))
  for (const [k, r] of Object.entries(fast.reasons)) {
    if (r.gradeAr?.trim()) uses.push({ field: 'grade', ar: r.gradeAr.trim(), where: `fasting:${k}`, hadith: null })
    if (r.attributionAr?.trim()) uses.push({ field: 'takhrij', ar: r.attributionAr.trim(), where: `fasting:${k}`, hadith: null })
  }
  const rem = readJson(P('data/reminders.json'))
  for (const [k, h] of Object.entries(rem.hadiths)) {
    if (h.gradeAr?.trim()) uses.push({ field: 'grade', ar: h.gradeAr.trim(), where: `reminders:${k}`, hadith: null })
    if (h.attributionAr?.trim()) uses.push({ field: 'takhrij', ar: h.attributionAr.trim(), where: `reminders:${k}`, hadith: null })
  }
  const fri = readJson(P('data/reminder-friday.json'))
  if (fri.friday?.gradeAr?.trim()) uses.push({ field: 'grade', ar: fri.friday.gradeAr.trim(), where: 'reminders:friday', hadith: null })
  return uses
}

/** data/mawaqif-grades/<lang>.json: the language's HadeethEnc grade and takhrij for each hadith of «أذكار المواقف». */
export function mawaqifGrades(lang) {
  const f = P('data/mawaqif-grades', `${lang}.json`)
  return fs.existsSync(f) ? readJson(f).rows ?? {} : {}
}

/** The salaf cards as the card shows them (web/src/v2/daily/salaf/salaf-model.ts, SalafCard.tsx). */
export function salafCards() {
  return readJson(P('data/salaf-daily.json')).cards
}
/** The lines the card composes, exactly as salaf-model.ts composes them. */
export const salafAttribution = (c) => (c.attribution === 'yurwa' ? `يُروى عن ${c.sayer}، ولا يثبت` : `قال ${c.sayer}`)
export const salafVolPage = (c) => c.vol_page.replace(/\s*-\s*/g, '، ')
export const salafSource = (c) => `«${c.book_title}» ${c.author_by}، ${salafVolPage(c)}`
/** The card's fixed labels (SalafCard.tsx). */
export const SALAF_LABELS = { title: 'من أقوال السلف', shamela: 'المكتبة الشاملة', proof: 'ثبوت الإسناد', explain: 'التوضيح' }
