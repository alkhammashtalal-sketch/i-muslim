// Every interface string of one language beside its Arabic and English (add-on 0072-add152 §3 أ3).
//
//   node scripts/i18n/inventory.mjs <lang> <out.json> [--merge]
//
// Writes { lang, stats, strings: [{ id, file, map, key, kind, ar, en, text, machine_call, machine_marked, missing,
// extra, fallback, read_only, generated_by }] }. `--merge` keeps the review fields (review_status, issue, issue_kind,
// fixed_text, back_ar, note) of an existing <out.json> by id. How strings are found: scripts/i18n/lib.mjs.
// The proof that none is missed (stats): per module, how many keys Arabic has and how many the language lacks
// (`missing`, each listed with what it falls back to), and `unclaimed_files`: files that hold a language's key but
// gave no map (expected empty; worker/test/i18n-inventory.test.ts holds it so).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ROOT, LANGS, NOT_TEXT_FILES, PAIRS, sourceFiles, mapsOfFile, nativeFiles, androidStrings, iosStrings, androidPath, iosPath, ANDROID_GENERATED, machineMarkedLangs } from './lib.mjs'

const PLURAL = /\.(zero|one|two|few|many)$/
const REVIEW_FIELDS = ['review_status', 'issue', 'issue_kind', 'fixed_text', 'back_ar', 'note']

/** Group key of a map across languages (the i18n files are one map). */
const groupOf = (m) => (m.map === 'i18n' && /^web\/src\/i18n\/[a-z]{2}\.ts$/.test(m.file) ? 'web/src/i18n/*.ts#' : `${m.file}#${m.map}/`)

export function collectMaps() {
  const groups = new Map()
  const claimed = new Set(NOT_TEXT_FILES)
  const seenLeaf = new Set()
  const found = []
  for (const file of sourceFiles()) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8')
    if (!/\b(ar|en)\b/.test(text)) continue
    let res
    try {
      res = mapsOfFile(file, text)
    } catch (e) {
      throw new Error(`${file}: ${e.message}`)
    }
    if (res.maps.length) for (const f of res.files) claimed.add(f)
    found.push(...res.maps.filter((m) => !m.notText))
  }
  // Maps whose strings are all in their own file first: they own them. A map that only gathers others' strings (an
  // index of the per-language files) adds nothing; one that mixes (local Arabic and English, imported eight) keeps
  // what nobody else has.
  const local = (m) => Object.values(m.langs).every((v) => v.leaves.every((l) => l.file === m.file))
  found.sort((a, b) => Number(local(b)) - Number(local(a)))
  for (const m of found) {
    const all = Object.values(m.langs).flatMap((v) => v.leaves)
    if (all.length && all.every((l) => seenLeaf.has(`${l.file}:${l.node.pos}`))) continue
    const fresh = {}
    for (const [code, v] of Object.entries(m.langs)) {
      const lv = v.leaves.filter((l) => !seenLeaf.has(`${l.file}:${l.node.pos}`))
      if (lv.length || !v.leaves.length) fresh[code] = { ...v, leaves: lv }
    }
    for (const l of all) seenLeaf.add(`${l.file}:${l.node.pos}`)
    m.langs = fresh
    const g = groupOf(m)
    const cur = groups.get(g) ?? { group: g, module: m.map === 'i18n' ? 'web/src/i18n/*.ts' : m.file, langs: {} }
    for (const [code, v] of Object.entries(m.langs)) cur.langs[code] = { ...v, file: v.leaves[0]?.file ?? m.file }
    groups.set(g, cur)
  }
  // the eight-only maps take their Arabic and English from their pair
  for (const [eight, ref] of Object.entries(PAIRS)) {
    const a = groups.get(`${eight}/`)
    const b = groups.get(`${ref}/`)
    if (!a && !b) continue
    if (!a || !b) throw new Error(`pair ${eight} ⇐ ${ref}: not found`)
    a.langs.ar = b.langs.ar
    a.langs.en = b.langs.en
    a.subset = true
    b.ar_en_only = true
  }
  return { groups, claimed }
}

/** Files that look like they hold a language's own text but gave no map (the proof that the scan found them all). */
export function unclaimedFiles(claimed) {
  const out = []
  for (const file of sourceFiles()) {
    if (claimed.has(file)) continue
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8')
    // two or more of the eight as keys at a line's start, or a const named by one with a type
    const keys = new Set([...text.matchAll(/^\s*"?(ur|id|ms|tr|fr|es|bn|hi)"?\s*:\s*[^\s]/gm)].map((m) => m[1]))
    if (keys.size >= 3 || /^(export )?const (ur|ms|tr|bn|hi)\s*:\s*[A-Z]/m.test(text)) out.push(file)
  }
  return out
}

const byKey = (lv) => new Map((lv?.leaves ?? []).map((l) => [l.key, l]))

export function inventory(lang, { maps = collectMaps(), withLoc = false } = {}) {
  if (!LANGS.includes(lang)) throw new Error(`unknown language ${lang}`)
  const mm = machineMarkedLangs()
  const strings = []
  const modules = {}
  const stat = (mod) => (modules[mod] ??= { maps: 0, ar_keys: 0, entries: 0, missing: 0, extra: 0, machine_call: 0 })
  for (const g of maps.groups.values()) {
    const ar = g.langs.ar
    const en = g.langs.en
    const own = g.langs[lang]
    if (!ar && !en) continue
    const s = stat(g.module)
    s.maps++
    const A = byKey(ar)
    const E = byKey(en)
    const L = byKey(own)
    const ref = ar ? A : E
    s.ar_keys += ref.size
    const keys = [...ref.keys(), ...[...L.keys()].filter((k) => !ref.has(k))]
    for (const key of keys) {
      const a = A.get(key) ?? A.get(`${key}~0`)
      const e = E.get(key) ?? E.get(`${key}~0`)
      const l = lang === 'ar' ? a : lang === 'en' ? e : L.get(key)
      const missing = !l && ref.has(key)
      if (missing && PLURAL.test(key)) continue // a plural form the language's rules may not use
      const entry = {
        id: g.group + key,
        file: l?.file ?? own?.file ?? null,
        map: g.group.replace(/[#/]$/, ''),
        key,
        kind: (l ?? a ?? e).kind,
        code: !!(l ?? a ?? e).code || undefined,
        ar: a?.value ?? null,
        en: e?.value ?? null,
        text: l?.value ?? null,
        machine_call: !!l?.machine,
        machine_marked: mm.has(lang),
      }
      if (withLoc && l) entry.loc = { file: l.file, start: l.start, end: l.end, kind: l.kind }
      if (missing && g.subset) {
        entry.absent = true
        entry.fallback = 'English (the lesson’s content, by design: web/src/lessons/chrome.ts)'
        s.absent = (s.absent ?? 0) + 1
      } else if (missing && !own) {
        entry.absent = true // the map holds Arabic and English only
        entry.fallback = g.ar_en_only ? 'English (lesson content, by design)' : 'language absent from the map'
        s.absent = (s.absent ?? 0) + 1
      } else if (missing) {
        entry.missing = true
        entry.fallback = own.bases.length ? own.bases.join(',') : 'none'
        // what the reader sees instead: the base language's text (`...id`, machine() over en)
        const base = own.bases.map((b) => b.replace(/^\.\.\./, '')).find((b) => g.langs[b] || b === 'en' || b === 'base')
        const bl = base && g.langs[base] ? byKey(g.langs[base]).get(key) : base ? e : null
        if (bl) entry.fallback_text = bl.value
        if (withLoc) {
          const parentKey = key.includes('.') ? key.slice(0, key.lastIndexOf('.')) : ''
          const obj = own.objs?.get(parentKey)
          if (obj) entry.insert = { ...obj, prop: key.slice(key.lastIndexOf('.') + 1) }
        }
        s.missing++
      }
      if (!ref.has(key)) {
        entry.extra = true
        s.extra++
      }
      if (entry.machine_call) s.machine_call++
      s.entries++
      strings.push(entry)
    }
  }
  // Android and iOS resources.
  const nat = nativeFiles()
  for (const f of nat.android) {
    const mod = `android:${f}`
    if (NOT_TEXT_FILES.has(mod)) continue
    const s = stat(mod)
    s.maps++
    const A = new Map(androidStrings(androidPath('ar', f)).map((x) => [x.key, x]))
    const E = new Map(androidStrings(androidPath('en', f)).map((x) => [x.key, x]))
    const L = new Map(androidStrings(androidPath(lang, f)).map((x) => [x.key, x]))
    s.ar_keys += A.size
    for (const key of [...A.keys(), ...[...L.keys()].filter((k) => !A.has(k))]) {
      const l = L.get(key)
      const entry = { id: `${mod}#${key}`, file: androidPath(lang, f), map: mod, key, kind: 'android', ar: A.get(key)?.value ?? null, en: E.get(key)?.value ?? null, text: l?.value ?? null, machine_call: false, machine_marked: mm.has(lang) }
      if (ANDROID_GENERATED[f]) entry.generated_by = ANDROID_GENERATED[f]
      if (withLoc && l) entry.loc = { file: androidPath(lang, f), start: l.start, end: l.end, kind: 'android' }
      if (!l) (entry.missing = true), (entry.fallback = 'values (Arabic)'), s.missing++
      if (!A.has(key)) (entry.extra = true), s.extra++
      s.entries++
      strings.push(entry)
    }
  }
  for (const f of nat.ios) {
    const mod = `ios:${f}`
    const s = stat(mod)
    s.maps++
    const A = new Map(iosStrings(iosPath('ar', f)).map((x) => [x.key, x]))
    const E = new Map(iosStrings(iosPath('en', f)).map((x) => [x.key, x]))
    const L = new Map(iosStrings(iosPath(lang, f)).map((x) => [x.key, x]))
    s.ar_keys += A.size
    for (const key of [...A.keys(), ...[...L.keys()].filter((k) => !A.has(k))]) {
      const l = L.get(key)
      const entry = { id: `${mod}#${key}`, file: iosPath(lang, f), map: mod, key, kind: 'ios', ar: A.get(key)?.value ?? null, en: E.get(key)?.value ?? null, text: l?.value ?? null, machine_call: false, machine_marked: mm.has(lang), read_only: true }
      if (!l) (entry.missing = true), (entry.fallback = 'development language'), s.missing++
      if (!A.has(key)) (entry.extra = true), s.extra++
      s.entries++
      strings.push(entry)
    }
  }
  for (const e of strings) for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k]
  const total = Object.values(modules).reduce((a, s) => a + s.entries, 0)
  return {
    lang,
    tool: 'scripts/i18n/inventory.mjs',
    stats: {
      modules,
      total,
      missing: strings.filter((e) => e.missing).length,
      absent: strings.filter((e) => e.absent).length,
      extra: strings.filter((e) => e.extra).length,
      unclaimed_files: unclaimedFiles(maps.claimed),
    },
    strings,
  }
}

export function merge(fresh, old) {
  const prev = new Map((old?.strings ?? []).map((e) => [e.id, e]))
  for (const e of fresh.strings) {
    const p = prev.get(e.id)
    if (!p) continue
    for (const f of REVIEW_FIELDS) if (p[f] !== undefined) e[f] = p[f]
  }
  return fresh
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [lang, out, ...flags] = process.argv.slice(2)
  if (!lang || !out) {
    console.error('usage: node scripts/i18n/inventory.mjs <lang> <out.json> [--merge]')
    process.exit(2)
  }
  let inv = inventory(lang)
  if (flags.includes('--merge') && fs.existsSync(out)) inv = merge(inv, JSON.parse(fs.readFileSync(out, 'utf8')))
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true })
  fs.writeFileSync(out, JSON.stringify(inv, null, 1) + '\n')
  const s = inv.stats
  console.log(`inventory ${lang}: ${s.total} strings in ${Object.keys(s.modules).length} modules; missing ${s.missing}, Arabic/English-only ${s.absent}, extra ${s.extra}, unclaimed files ${s.unclaimed_files.length}`)
  for (const f of s.unclaimed_files) console.log(`  unclaimed: ${f}`)
}
