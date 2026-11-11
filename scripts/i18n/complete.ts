// Zero missing (add-on 0072-add157 §7.1): every string of the app in every language, and what a reader of each
// language still sees in another one. Run through vite-node (the tables are TypeScript):
//   cd worker && npx vite-node ../scripts/i18n/complete-cli.ts -- [--json <out.json>] [--gate] [--write-baseline]
//
// What a language must have, by where the string lives:
//   - the ten's strings beside Arabic in each module (scripts/i18n/inventory.mjs): the eight (ur … hi) by their own
//     inventory (a key the language lacks, or a map that holds Arabic and English only, is a gap); a later language
//     (shared/langs.ts, `strings: 'pack'`) by its pack (scripts/i18n/pack-lib.ts: every string the tables need) and, for
//     a map no table carries to the packs, every key of it (the later languages read its English);
//   - the lessons' own words (web/src/lessons/tr/source.json, scripts/i18n/lesson-source.mjs): every line in
//     web/src/lessons/tr/<code>.json, with the placeholders of its English and, in a language not written in Latin
//     letters, no Latin word but the names the packs keep;
//   - the app's native strings for the later languages (Android's values-xx, iOS's <tag>.lproj; scripts/i18n/lib.mjs
//     androidDirOf/iosDirOf, add-on 0072-add158 §1.8): every key of the Arabic files, each a gap until written.
// Not counted (each with its reason in NOT_SHOWN): the model's prompt words, the names a language writes as English
// does (a reciter's name in a language written in Latin letters), and a quoted hadith HadeethEnc does not have in the
// language (its English is shown, by the sources' rule; scripts/i18n/hadith-langs.json).
//
// The gate (worker/test/langs-complete-0072-add157.test.ts, and web's build through scripts/i18n/complete-gate.mjs):
// a built language may have no gap but those listed in scripts/i18n/complete-baseline.json, the list of what is still
// to be translated; and the list may hold nothing that is no longer a gap, so it only shrinks. A language enters the
// release only with an empty list (add-on 0072-add157 §7.4).
import fs from 'node:fs'
import path from 'node:path'
import { BASE_LANGS, LANG_REGISTRY, PACK_LANGS, langEntry } from '../../shared/langs'
import { checkPack, loadTables, readPack, vars } from './pack-lib'
// @ts-expect-error a plain .mjs script
import { collectMaps, inventory } from './inventory.mjs'
// @ts-expect-error a plain .mjs script
import { androidDirOf, androidStrings, iosDirOf, iosStrings, nativeFiles, NOT_TEXT_FILES } from './lib.mjs'
// @ts-expect-error a plain .mjs script
import { LESSON_FILE } from './lesson-source.mjs'

export const ROOT = path.resolve(import.meta.dirname, '../..')
export const BASELINE = path.join(ROOT, 'scripts/i18n/complete-baseline.json')
const EIGHT = BASE_LANGS.filter((l) => l !== 'ar' && l !== 'en')

export type Gap = { id: string; kind: 'missing' | 'english-only' | 'no-pack-table' | 'pack' | 'lesson' | 'native'; en?: string | null; detail?: string }
export type LangResult = { lang: string; status: string; total: number; gaps: Gap[] }

type InvEntry = { id: string; map: string; key: string; kind: string; en: string | null; ar: string | null; text: string | null; missing?: boolean; absent?: boolean; extra?: boolean }

// Strings the app never shows a reader, or shows as English does in every language on purpose.
export const NOT_SHOWN: { test: RegExp; why: string }[] = [
  { test: /^worker\/src\/explain\.ts#/, why: 'the model’s prompt words (LANG_NAMES, TERMS): sent to the model, never shown' },
  { test: /^web\/src\/lessons\/chrome\.ts#/, why: 'the lessons’ frame words: counted as the lesson lines (web/src/lessons/tr/source.json)' },
]
// a lesson file's entry: counted by its line in source.json (and the function pieces by their templates)
const isLesson = (id: string) => LESSON_FILE.test(id)
// recitation.json's reciters and those added in 1.3 (recitation-more.json, add-on 0072-add160 §ب3)
const RECITER = /^web\/src\/config\/recitation(-more)?\.json#reciters\.\d+\.name\//
// The hadiths the app quotes beside its own lines, and the languages HadeethEnc has each in
// (scripts/i18n/hadith-langs.mjs): where HadeethEnc lacks the language, the quote's English translation is shown by
// the sources' rule (CLAUDE.md §4: a hadith in the reader's language from HadeethEnc only), not a gap.
const HADITH = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/i18n/hadith-langs.json'), 'utf8')) as { quotes: Record<string, string>; langs: Record<string, string[]> }
export const sourceLacks = (id: string, code: string) => id in HADITH.quotes && !(HADITH.langs[HADITH.quotes[id]] ?? []).includes(code)

// Languages written in another script than Latin (as pack-lib.ts's check): a Latin word there is English left.
export const nonLatin = (code: string) => {
  const e = langEntry(code)
  return !!e && (e.tag === 'zh-Hans' || ['fa', 'ps', 'ru', 'uz', 'am', 'ta', 'ml', 'th', 'ja', 'ur', 'bn', 'hi', 'ku'].includes(code) || e.dir === 'rtl')
}
// the names and marks the packs keep in Latin letters (pack-lib.ts), and the lesson's own (the reciter's mp3quran site)
const LATIN_OK = [/https?:\/\/\S+/g, /\b[\w.-]+\.(?:com|net|org|sa|ws)\b[\w/.?=&%#-]*/g, /\{[a-zA-Z0-9_]+\}/g, /\b(?:HadeethEnc|QuranEnc|Quran Foundation|Wikimedia Commons|three\.js|IBM Plex Sans Arabic|Amiri|Sahih International|CC BY-SA \d\.\d|CC BY \d\.\d|mp3quran|Abdulrahman Alsudaes)\b/g]
const latinLeft = (s: string) => LATIN_OK.reduce((t, r) => t.replace(r, ' '), s)

// A word written in two scripts (a Devanagari letter typed inside a Cyrillic word looks right and reads wrong).
const SCRIPTS = ['Latin', 'Cyrillic', 'Arabic', 'Devanagari', 'Bengali', 'Han', 'Hiragana', 'Katakana', 'Thai', 'Tamil', 'Malayalam', 'Ethiopic', 'Greek'].map((n) => [n, new RegExp(`\\p{Script=${n}}`, 'u')] as const)
export function mixedWords(s: string): string[] {
  return (s.replace(/ﷺ/g, " ").match(/[\p{L}\p{M}]+/gu) ?? []).filter((w) => {
    const found = new Set(SCRIPTS.filter(([, r]) => r.test(w)).map(([n]) => n))
    // Chinese and Japanese write without spaces: a name in Latin letters beside their characters is normal there
    const cjk = ['Han', 'Hiragana', 'Katakana']
    if ([...found].some((x) => cjk.includes(x))) for (const x of [...found]) if (cjk.includes(x) || x === 'Latin') found.delete(x)
    return found.size > 1
  })
}

type Row = { k: string; en: string; ar: string; ids: string[] }
export function lessonRows(): Row[] {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/lessons/tr/source.json'), 'utf8')).rows
}
export function lessonFile(code: string): Record<string, string> | null {
  const f = path.join(ROOT, 'web/src/lessons/tr', `${code}.json`)
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null
}

/** The lesson lines a language's file lacks or has wrong. */
export function lessonGaps(code: string, rows = lessonRows()): Gap[] {
  const file = lessonFile(code) ?? {}
  const gaps: Gap[] = []
  for (const r of rows) {
    const v = file[r.k]
    const id = `lesson:${r.k}`
    if (typeof v !== 'string' || !v.trim()) {
      gaps.push({ id, kind: 'lesson', en: r.en })
      continue
    }
    if (vars(v).join() !== vars(r.en).join()) gaps.push({ id, kind: 'lesson', en: r.en, detail: `placeholders ${vars(v)} ≠ ${vars(r.en)}` })
    else if (nonLatin(code) && /[A-Za-z]{3,}/.test(latinLeft(v))) gaps.push({ id, kind: 'lesson', en: r.en, detail: `Latin left: ${latinLeft(v).match(/[A-Za-z]{3,}/g)?.slice(0, 3).join(' ')}` })
    else if (mixedWords(v).length) gaps.push({ id, kind: 'lesson', en: r.en, detail: `a word of two scripts: ${mixedWords(v).slice(0, 3).join(' ')}` })
  }
  // nothing the source does not have (a line of an English that changed: its new key is asked for above)
  const keys = new Set(rows.map((r) => r.k))
  for (const k of Object.keys(file)) if (!k.startsWith('_') && !keys.has(k)) gaps.push({ id: `lesson:${k}`, kind: 'lesson', detail: 'a key source.json does not have (an old line): remove it' })
  return gaps
}

/** Whether a module map (inventory) is carried to the packs by a table (withPacks/localizeData). */
function covered(map: string, tableIds: string[]) {
  const id = map === 'web/src/i18n/*.ts' ? 'web/src/i18n#STRINGS' : map
  return tableIds.some((t) => id === t || id.startsWith(`${t}.`) || id.startsWith(`${t}/`) || (!t.includes('#') && id.startsWith(`${t}#`)))
}

const shownTo = (e: InvEntry, code: string) => {
  if (NOT_SHOWN.some((n) => n.test.test(e.id))) return false
  // a reciter's name as mp3quran writes it in English is the name itself in a language written in Latin letters
  if (RECITER.test(e.id) && !nonLatin(code)) return false
  if (sourceLacks(e.id, code)) return false
  return true
}

export async function completeness(codes?: string[]): Promise<LangResult[]> {
  const maps = collectMaps()
  const tables = [...(await loadTables()).values()]
  const tableIds = tables.map((t) => t.id)
  const rows = lessonRows()
  const base: InvEntry[] = inventory('ar', { maps }).strings
  // a later language written inline in a module's map (the bells' texts, which the Worker reads without packs): its keys
  const inline = new Map<string, Set<string>>()
  for (const g of (maps.groups as Map<string, { group: string; langs: Record<string, { leaves: { key: string }[] }> }>).values())
    for (const [code, v] of Object.entries(g.langs)) for (const l of v.leaves) inline.set(`${code}\u0000${g.group}${l.key}`, new Set())
  const hasInline = (code: string, id: string) => inline.has(`${code}\u0000${id}`) || inline.has(`${code}\u0000${id}~0`)
  const out: LangResult[] = []
  const nat = nativeFiles()
  const reciterNames = readReciterNames()
  for (const entry of LANG_REGISTRY) {
    const code = entry.code
    if (code === 'ar' || code === 'en' || (codes && !codes.includes(code))) continue
    const gaps: Gap[] = []
    let total = 0
    const isEight = (EIGHT as readonly string[]).includes(code)
    if (isEight) {
      const inv: InvEntry[] = inventory(code, { maps }).strings
      for (const e of inv) {
        if (e.extra || isLesson(e.id) || !shownTo(e, code)) continue
        if (e.kind === 'ios' || e.kind === 'android') {
          total++
          if (e.missing) gaps.push({ id: e.id, kind: 'native', en: e.en })
          continue
        }
        total++
        if (RECITER.test(e.id) && reciterNames[code]?.[e.id]) continue
        if (e.missing) gaps.push({ id: e.id, kind: 'missing', en: e.en })
        else if (e.absent) gaps.push({ id: e.id, kind: 'english-only', en: e.en })
      }
    } else {
      // the pack: every string the tables need, and nothing wrong
      const { problems, needed } = checkPack(code, readPack(code) ?? {}, tables)
      total += needed
      for (const p of problems) gaps.push({ id: `pack:${p.table}#${p.key}`, kind: 'pack', detail: `${p.kind}${p.detail ? ` ${p.detail}` : ''}` })
      // the maps no table carries: the later languages read their English (or Arabic)
      for (const e of base) {
        if (e.kind === 'ios' || e.kind === 'android' || isLesson(e.id) || !shownTo(e, code) || NOT_TEXT_FILES.has(e.map.split('#')[0])) continue
        if (covered(e.map, tableIds)) continue
        total++
        if (hasInline(code, e.id)) continue
        if (RECITER.test(e.id) && reciterNames[code]?.[e.id]) continue
        gaps.push({ id: e.id, kind: 'no-pack-table', en: e.en })
      }
      // the native strings: Android's values-xx and iOS's <tag>.lproj (scripts/i18n/native-later.mjs)
      for (const f of nat.android as Set<string>) {
        if (NOT_TEXT_FILES.has(`android:${f}`)) continue
        for (const s of androidStrings(`web/android/app/src/main/res/values/${f}`) as { key: string; value: string }[]) {
          total++
          const own = androidStrings(`web/android/app/src/main/res/${androidDirOf(code)}/${f}`) as { key: string; value: string }[]
          if (!own.some((x) => x.key === s.key && x.value.trim())) gaps.push({ id: `android:${f}#${s.key}`, kind: 'native', en: s.value })
        }
      }
      for (const f of nat.ios as Set<string>) {
        for (const s of iosStrings(`web/ios/App/App/ar.lproj/${f}`) as { key: string; value: string }[]) {
          total++
          const own = iosStrings(`web/ios/App/App/${iosDirOf(code)}/${f}`) as { key: string; value: string }[]
          if (!own.some((x) => x.key === s.key && x.value.trim())) gaps.push({ id: `ios:${f}#${s.key}`, kind: 'native', en: s.key })
        }
      }
    }
    total += rows.length
    gaps.push(...lessonGaps(code, rows))
    out.push({ lang: code, status: entry.status, total, gaps })
  }
  return out
}

/** The reciters' names mp3quran publishes in a language (web/src/config/reciter-names.json), by inventory id. */
function readReciterNames(): Record<string, Record<string, string>> {
  const f = path.join(ROOT, 'web/src/config/reciter-names.json')
  if (!fs.existsSync(f)) return {}
  const d = JSON.parse(fs.readFileSync(f, 'utf8')) as { names: Record<string, Record<string, string>> }
  const out: Record<string, Record<string, string>> = {}
  for (const file of ['recitation.json', 'recitation-more.json']) {
    const f = path.join(ROOT, 'web/src/config', file)
    if (!fs.existsSync(f)) continue
    const rec = JSON.parse(fs.readFileSync(f, 'utf8')) as { reciters: { read: number }[] }
    for (const [lang, byRead] of Object.entries(d.names ?? {}))
      rec.reciters.forEach((r, i) => {
        if (byRead[String(r.read)]) (out[lang] ??= {})[`web/src/config/${file}#reciters.${i}.name/`] = byRead[String(r.read)]
      })
  }
  return out
}

export const pct = (r: LangResult) => (r.total ? Math.floor((1000 * (r.total - r.gaps.length)) / r.total) / 10 : 100)

export function readBaseline(): Record<string, string[]> {
  return fs.existsSync(BASELINE) ? (JSON.parse(fs.readFileSync(BASELINE, 'utf8')).gaps ?? {}) : {}
}

/** The gate: a built language's gaps beyond the baseline (new), and the baseline's entries that are no longer gaps
 *  (stale: remove them, the list only shrinks). */
export function gate(results: LangResult[], baseline = readBaseline()) {
  const fresh: string[] = []
  const stale: string[] = []
  for (const r of results) {
    if (r.status !== 'built') continue
    const allowed = new Set(baseline[r.lang] ?? [])
    const ids = new Set(r.gaps.map((g) => g.id))
    for (const g of r.gaps) if (!allowed.has(g.id)) fresh.push(`${r.lang} ${g.id} (${g.kind}${g.detail ? `: ${g.detail}` : ''})`)
    for (const id of allowed) if (!ids.has(id)) stale.push(`${r.lang} ${id}`)
  }
  for (const l of Object.keys(baseline)) if (!results.some((r) => r.lang === l && r.status === 'built')) stale.push(`${l} (not a built language)`)
  return { fresh, stale }
}
