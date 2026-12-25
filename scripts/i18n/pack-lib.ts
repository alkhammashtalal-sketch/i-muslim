// The later languages' packs (web/src/i18n/pack-core.ts, shared/langs.ts): which strings a pack must hold, and the
// check that keeps a built language complete. Read by scripts/i18n/pack-source.ts (the sheet a translator works
// from), scripts/i18n/pack-check.ts, and worker/test/langs-packs.test.ts. Run through vite-node or vitest (the string
// modules are TypeScript).
//
// What a pack must hold, table by table (every module that calls withPacks or localizeData; found by reading the
// source, so a new table is never missed):
//   every string of English's language object, by its dotted key, that at least one of the eight writes differently
//   from English (what all eight keep as English's own text, a name or a link, a pack may keep too); a plural object
//   as its forms: `other` and every other category Intl.PluralRules gives the language; nothing English does not have.
// And each string: the placeholders English has ({n}, {name}, …), all of them and no other (a plural form other than
// `other` may leave out the number, as Arabic's «يوم واحد»); not English's own text where the eight translate it; and
// in a language written in another script, no Latin word but the names and marks the app keeps in Latin.
import fs from 'node:fs'
import path from 'node:path'
import { BASE_LANGS, langEntry, LANG_REGISTRY, PACK_LANGS } from '../../shared/langs'
import { isPlural, TABLES, type Pack, type TableInfo } from '../../web/src/i18n/pack-core'

export const ROOT = path.resolve(import.meta.dirname, '../..')
const EIGHT = BASE_LANGS.filter((l) => l !== 'ar' && l !== 'en')

/** The modules that register a table: every file under web/src that calls withPacks or localizeData. */
export function tableModules(): string[] {
  const out: string[] = []
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) && e.name !== 'pack-core.ts') {
        const src = fs.readFileSync(p, 'utf8')
        if (/\bwithPacks(<[^(]*>)?\(|\blocalizeData\(/.test(src)) out.push(p)
      }
    }
  }
  walk(path.join(ROOT, 'web/src'))
  return out.sort()
}

/** Imports every table module, so TABLES holds them all. */
export async function loadTables(): Promise<Map<string, TableInfo>> {
  for (const m of tableModules()) await import(m)
  return TABLES
}

/** A language object's strings by dotted key; plural objects by their forms ('days.one'); arrays by index. */
export function flatten(v: unknown, prefix = '', out: Record<string, string> = {}, plurals?: Set<string>): Record<string, string> {
  const key = (k: string | number) => (prefix ? `${prefix}.${k}` : String(k))
  if (typeof v === 'string') {
    out[prefix] = v
    return out
  }
  if (Array.isArray(v)) {
    v.forEach((x, i) => flatten(x, key(i), out, plurals))
    return out
  }
  if (v && typeof v === 'object') {
    if (isPlural(v)) plurals?.add(prefix)
    for (const [k, x] of Object.entries(v)) flatten(x, key(k), out, plurals)
  }
  return out
}

export type Need = { key: string; en: string; ar: string; eight: Record<string, string | undefined>; plural?: string }
export type TableNeeds = { id: string; kind: 'table' | 'data'; needs: Need[]; plurals: Set<string> }

const FORM = /\.(zero|one|two|few|many|other)$/

/** The strings a pack must hold for one table (see the header). Plural forms are listed by English's `other`, with
 *  `plural` set to the object's key: the language's own categories are asked for by the check. */
export function needsOf(t: TableInfo): TableNeeds {
  const plurals = new Set<string>()
  const en = flatten(t.base.en, '', {}, plurals)
  const ar = flatten(t.base.ar)
  const eight = Object.fromEntries(EIGHT.map((l) => [l, flatten(t.base[l])]))
  const needs: Need[] = []
  const seenPlural = new Set<string>()
  for (const [key, text] of Object.entries(en)) {
    if (!text.trim()) continue
    const m = FORM.exec(key)
    const pl = m && plurals.has(key.slice(0, -m[0].length)) ? key.slice(0, -m[0].length) : null
    if (pl) {
      if (seenPlural.has(pl)) continue
      seenPlural.add(pl)
      // the plural is needed when one of the eight writes any of its forms differently
      const differs = EIGHT.some((l) => Object.entries(en).some(([k, v]) => k.startsWith(`${pl}.`) && FORM.test(k) && eight[l][k] !== undefined && eight[l][k] !== v) || Object.keys(eight[l]).some((k) => k.startsWith(`${pl}.`) && en[k] === undefined))
      if (differs) needs.push({ key: `${pl}.other`, en: en[`${pl}.other`], ar: ar[`${pl}.other`] ?? '', eight: Object.fromEntries(EIGHT.map((l) => [l, eight[l][`${pl}.other`]])), plural: pl })
      continue
    }
    const differs = EIGHT.some((l) => eight[l][key] !== undefined && eight[l][key] !== text)
    if (differs) needs.push({ key, en: text, ar: ar[key] ?? '', eight: Object.fromEntries(EIGHT.map((l) => [l, eight[l][key]])) })
  }
  return { id: t.id, kind: t.kind, needs, plurals }
}

export const vars = (s: string) => [...new Set([...String(s).matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]))].sort()

// Names and marks the app keeps in Latin letters in every script (links, sources' own names, the platforms, units).
const NAMES_KEPT = [
  'Wikimedia Commons',
  'Flickr',
  'Assabile',
  'NeinaaQari',
  'Sherzaad1',
  'Hudhayfah Ammar',
  // the lessons' photos (add-on 0072-add156 §3), credited as their pages give them
  'Pharouqenr',
  'Nahedismaeil2',
  'Wolfgang Sauber',
  'Muhamad Izzul Fiqih',
  'Copyrighted free use',
  'CC BY-SA 3.0',
  'CC BY-SA 2.0',
  'Deep Star Maps 2020',
  'CGI Moon Kit',
  'NOAA',
  'ChatGPT',
  'Astra',
  'App',
  'Adhan Recordings from Doha, Qatar',
  'KFGQPC Nastaleeq 15 lines layout',
  'GNU General Public License',
  'Public Domain Mark 1\.0',
  'Quranic Arabic Corpus',
  'SIL Open Font License',
  'IBM Plex Sans Arabic',
  'Markazi Text',
  'Sahih International',
  'Ayman dhū alghiná',
  'Internet Archive',
  'KFGQPC V4 layout',
  'Quran Foundation',
  'Live Activities',
  'Uthmani Tajweed',
  'CC BY-SA 4\.0',
  'Live Activity',
  'OpenStreetMap',
  'Content Sync',
  'Amiri Quran',
  'Google Maps',
  // Google's store by its own label where a language keeps the word (add-on 0072-add179 §3)
  'Play Маркет',
  'Play ストア',
  'Play Store',
  'Play 商店',
  'Umm al-Qura',
  'CC BY 4\.0',
  'Cloudflare',
  'GODL-India',
  'HadeethEnc',
  'IslamHouse',
  'Open-Meteo',
  'Workers AI',
  'Anthropic',
  'App Store',
  'Bluetooth',
  'Capacitor',
  'EveryAyah',
  'Instagram',
  'King Fahd',
  'Nastaleeq',
  'Word root',
  'DeepSeek',
  'GeoNames',
  'Hey Siri',
  'QuranEnc',
  'QuranWBW',
  'mp3quran',
  'Android',
  'CarPlay',
  'IndoPak',
  'Tarteel',
  'Uthmani',
  'WebView',
  'Whisper',
  'Chrome',
  'Claude',
  'Englsh',
  'GitHub',
  'Google',
  'KFGQPC',
  'Muslim',
  'Safari',
  'Tanzil',
  'bge-m3',
  'iCloud',
  'iPhone',
  'magvar',
  'Amiri',
  'Apple',
  'Focus',
  'React',
  'Wi-Fi',
  'adhan',
  'FSRS',
  'HAFS',
  'JSON',
  'Noto',
  'SM-2',
  'Siri',
  'iPad',
  'GNU',
  'GPS',
  'MIT',
  'NFC',
  'OFL',
  'PDF',
  'QUL',
  'iOS',
  'AI',
  'GB',
  'ID',
  'KB',
  'MB',
  'OK',
  'QR',
  'XS',
  'km',
].sort((a, b) => b.length - a.length)

const LATIN_KEPT = [
  /https?:\/\/\S+/g,
  /\b[\w.-]+\.(?:com|net|org|sa|ws|ai|io|ru|gov\.sa|foundation)\b[\w/.?=&%#-]*/g,
  // longest first, so a name is never cut by a shorter one inside it
  new RegExp(`(?<![A-Za-z])(?:${NAMES_KEPT.join('|')})(?![A-Za-z])`, 'g'),
  /\{[a-zA-Z0-9_]+\}/g,
  /(^|[^A-Za-z])i([^A-Za-z]|$)/g, // the «i» mark
]
const latinLeft = (s: string) => LATIN_KEPT.reduce((t, r) => t.replace(r, ' '), s)

export type Problem = { table: string; key: string; kind: 'missing' | 'extra' | 'vars' | 'plural' | 'english' | 'latin' | 'empty'; detail?: string }

/** The pack's problems against every table (see the header). */
export function checkPack(code: string, pack: Pack, tables: Iterable<TableInfo>): { problems: Problem[]; needed: number; done: number } {
  const entry = langEntry(code)
  if (!entry) throw new Error(`${code}: not in shared/langs.ts`)
  // a language written in another script than Latin (wave 1: Han, Arabic, Cyrillic; wave 2: Ethiopic, Tamil, Malayalam,
  // Thai, Japanese, and Central Kurdish in Arabic script)
  const latinScript = entry.tag === 'zh-Hans' || ['fa', 'ps', 'ru', 'uz', 'am', 'ta', 'ml', 'th', 'ja'].includes(code) || entry.dir === 'rtl'
  const cats = new Intl.PluralRules(entry.tag).resolvedOptions().pluralCategories as string[]
  const problems: Problem[] = []
  const sameOnPurpose = new Set(((pack._meta as { same_as_english?: string[] } | undefined)?.same_as_english ?? []) as string[])
  let needed = 0
  let done = 0
  const known = new Set<string>()
  for (const t of tables) {
    known.add(t.id)
    const { needs, plurals } = needsOf(t)
    const own = (pack[t.id] ?? {}) as Record<string, string>
    const enFlat = flatten(t.base.en)
    for (const n of needs) {
      needed++
      if (n.plural) {
        const forms = Object.keys(own).filter((k) => k.startsWith(`${n.plural}.`) && FORM.test(k) && k.slice(n.plural.length + 1).indexOf('.') < 0)
        if (!forms.length) {
          problems.push({ table: t.id, key: n.key, kind: 'missing' })
          continue
        }
        const lack = cats.filter((c) => !forms.includes(`${n.plural}.${c}`))
        const odd = forms.filter((f) => !cats.includes(f.slice(n.plural!.length + 1)))
        if (lack.length || odd.length) problems.push({ table: t.id, key: n.plural, kind: 'plural', detail: `${lack.length ? `lacks ${lack.join(',')}` : ''}${odd.length ? ` not of ${code}: ${odd.join(',')}` : ''}`.trim() })
        const other = own[`${n.plural}.other`]
        if (other !== undefined && vars(other).join() !== vars(n.en).join()) problems.push({ table: t.id, key: `${n.plural}.other`, kind: 'vars', detail: `${vars(other)} ≠ ${vars(n.en)}` })
        for (const f of forms) if (vars(own[f]).some((v) => !vars(n.en).includes(v))) problems.push({ table: t.id, key: f, kind: 'vars', detail: `${vars(own[f])} ⊄ ${vars(n.en)}` })
        done++
        continue
      }
      const text = own[n.key]
      if (text === undefined) {
        problems.push({ table: t.id, key: n.key, kind: 'missing' })
        continue
      }
      done++
      // a direction is the language's own
      if (n.en === 'ltr' || n.en === 'rtl') {
        if (text !== entry.dir) problems.push({ table: t.id, key: n.key, kind: 'english', detail: `the direction of ${code} is ${entry.dir}` })
        continue
      }
      if (!text.trim()) problems.push({ table: t.id, key: n.key, kind: 'empty' })
      if (vars(text).join() !== vars(n.en).join()) problems.push({ table: t.id, key: n.key, kind: 'vars', detail: `${vars(text)} ≠ ${vars(n.en)}` })
      // the same as English only where the pack says so on purpose (a name the language writes as English does: «Ramadan»)
      if (text === n.en && /[A-Za-z]{3,}/.test(latinLeft(n.en)) && !sameOnPurpose.has(`${t.id}/${n.key}`)) problems.push({ table: t.id, key: n.key, kind: 'english' })
      if (latinScript && /[A-Za-z]{2,}/.test(latinLeft(text))) problems.push({ table: t.id, key: n.key, kind: 'latin', detail: latinLeft(text).match(/[A-Za-z]{2,}/g)?.slice(0, 4).join(' ') })
      // no word of two scripts (a Latin «a» typed inside a Cyrillic word looks right and reads wrong)
      const mixed = (text.match(/[\p{L}\p{M}]+/gu) ?? []).filter((w) => /[A-Za-z]/.test(w) && /[\u0400-\u04FF\u0600-\u06FF\u4E00-\u9FFF\u1200-\u137F\u0B80-\u0BFF\u0D00-\u0D7F\u0E00-\u0E7F\u3040-\u30FF]/u.test(w))
      if (mixed.length) problems.push({ table: t.id, key: n.key, kind: 'latin', detail: `mixed: ${mixed.join(' ')}` })
    }
    // nothing English does not have (a typo would never be read)
    for (const k of Object.keys(own)) {
      const m = FORM.exec(k)
      const base = m ? k.slice(0, -m[0].length) : null
      if (enFlat[k] === undefined && !(base !== null && plurals.has(base))) problems.push({ table: t.id, key: k, kind: 'extra' })
    }
  }
  for (const id of Object.keys(pack)) if (id !== '_meta' && !known.has(id)) problems.push({ table: id, key: '*', kind: 'extra', detail: 'no such table' })
  return { problems, needed, done }
}

export const packPath = (code: string) => path.join(ROOT, 'web/src/i18n/packs', `${code}.json`)
export const readPack = (code: string): Pack | null => (fs.existsSync(packPath(code)) ? (JSON.parse(fs.readFileSync(packPath(code), 'utf8')) as Pack) : null)
export { LANG_REGISTRY, PACK_LANGS }
