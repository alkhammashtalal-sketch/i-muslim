// One read of data/processed/hadith.jsonl for the whole unit run (add-on 0072-add158 §2.1).
//
// The file is 322 MB since the languages of add152, and some thirty test files read it, each on its own: under load
// they passed vitest's 30 s timeout. Vitest runs each file in its own module context, so a cache in memory is not
// shared; the cache is on disk instead. The first reader (vitest's globalSetup, hadith-cache-setup.ts, before any
// test file) splits the file once into one file per language, its lines verbatim and in the file's order, and an
// index of each id's lines (their byte offsets); the tests then read only the languages or the ids they check.
// The cache is keyed by the file's real path, size and modification time, so a new hadith.jsonl builds a new one.
// Nothing about what a test checks changes: it gets the very lines it read before, filtered by their parsed `lang`
// (a superset of any prefix test a caller still applies) or by their parsed `id`.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
/** The file the tests check (HADITH_JSONL in the environment, as sky-options and sky-after-rain allowed before). */
export const HADITH_JSONL = process.env.HADITH_JSONL ?? path.join(ROOT, 'data/processed/hadith.jsonl')
export const HAS_HADITH = fs.existsSync(HADITH_JSONL)

// in the system's temporary folder: the worktrees share data/processed (a link to one folder), so they share the cache
const CACHE_ROOT = path.join(os.tmpdir(), 'imuslim-hadith-jsonl')

/** The cache's folder for the file as it is now. */
const prefixOf = (real: string) => real.replace(/[^A-Za-z0-9]+/g, '_').slice(-80)
function cacheDir(file = HADITH_JSONL): string {
  const real = fs.realpathSync(file)
  const st = fs.statSync(real)
  return path.join(CACHE_ROOT, `${prefixOf(real)}-${st.size}-${Math.floor(st.mtimeMs)}`)
}

type Index = Record<string, [number, number][]>

/** Builds the cache if it is not there (atomically: written aside, then renamed into place). Returns its folder. */
export function ensureHadithCache(file = HADITH_JSONL): string {
  const dir = cacheDir(file)
  if (fs.existsSync(path.join(dir, 'index.json'))) return dir
  const tmp = `${dir}.tmp-${process.pid}-${Date.now()}`
  fs.mkdirSync(tmp, { recursive: true })
  const byLang = new Map<string, string[]>()
  const index: Index = {}
  const fd = fs.openSync(file, 'r')
  const CHUNK = 32 * 1024 * 1024
  const buf = Buffer.alloc(CHUNK)
  let carry = Buffer.alloc(0)
  let base = 0 // the file offset of carry[0]
  const take = (line: Buffer, at: number) => {
    if (line.length === 0) return
    const text = line.toString('utf8')
    if (!text.trim()) return
    const r = JSON.parse(text) as { lang?: unknown; id?: unknown }
    const lang = String(r.lang)
    if (!byLang.has(lang)) byLang.set(lang, [])
    byLang.get(lang)!.push(text)
    const id = String(r.id)
    ;(index[id] ??= []).push([at, line.length])
  }
  for (;;) {
    const n = fs.readSync(fd, buf, 0, CHUNK, null)
    if (n === 0) break
    const data = carry.length ? Buffer.concat([carry, buf.subarray(0, n)]) : Buffer.from(buf.subarray(0, n))
    let start = 0
    for (let nl = data.indexOf(10, start); nl !== -1; nl = data.indexOf(10, start)) {
      take(data.subarray(start, nl), base + start)
      start = nl + 1
    }
    carry = Buffer.from(data.subarray(start))
    base += start
  }
  take(carry, base)
  fs.closeSync(fd)
  for (const [lang, lines] of byLang) fs.writeFileSync(path.join(tmp, `${lang}.jsonl`), lines.join('\n'))
  fs.writeFileSync(path.join(tmp, 'index.json'), JSON.stringify(index))
  try {
    fs.renameSync(tmp, dir)
  } catch {
    // another run built it first
    fs.rmSync(tmp, { recursive: true, force: true })
  }
  // caches of an older copy of this file, untouched for a day (no run still reading them), are removed
  const prefix = `${prefixOf(fs.realpathSync(file))}-`
  for (const d of fs.readdirSync(CACHE_ROOT))
    if (d.startsWith(prefix) && path.join(CACHE_ROOT, d) !== dir && Date.now() - fs.statSync(path.join(CACHE_ROOT, d)).mtimeMs > 86_400_000)
      fs.rmSync(path.join(CACHE_ROOT, d), { recursive: true, force: true })
  return dir
}

const linesMemo = new Map<string, string[]>()
/** The verbatim lines of hadith.jsonl in the given languages (each parsed `lang`), in the file's order within each
 *  language, the languages in the order given. */
export function hadithLines(...langs: string[]): string[] {
  if (!HAS_HADITH) return []
  const dir = ensureHadithCache()
  const out: string[] = []
  for (const lang of langs) {
    if (!linesMemo.has(lang)) {
      const f = path.join(dir, `${lang}.jsonl`)
      linesMemo.set(lang, fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n') : [])
    }
    out.push(...linesMemo.get(lang)!)
  }
  return out
}

let indexMemo: Index | null = null
/** The verbatim lines of hadith.jsonl, in every language, whose parsed `id` is one of `ids`, in the file's order. */
export function hadithLinesOf(ids: Iterable<string>): string[] {
  if (!HAS_HADITH) return []
  const dir = ensureHadithCache()
  indexMemo ??= JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')) as Index
  const spans = [...new Set([...ids].map(String))].flatMap((id) => indexMemo![id] ?? []).sort((a, b) => a[0] - b[0])
  const fd = fs.openSync(HADITH_JSONL, 'r')
  try {
    return spans.map(([at, len]) => {
      const b = Buffer.alloc(len)
      fs.readSync(fd, b, 0, len, at)
      return b.toString('utf8')
    })
  } finally {
    fs.closeSync(fd)
  }
}

/** The languages the file has (from the cache's files). */
export function hadithLangs(): string[] {
  if (!HAS_HADITH) return []
  return fs
    .readdirSync(ensureHadithCache())
    .filter((f) => f.endsWith('.jsonl'))
    .map((f) => f.replace(/\.jsonl$/, ''))
}
