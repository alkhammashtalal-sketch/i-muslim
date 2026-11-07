// add-on 0072-add157 §5.2: every daily card's source link opens (HTTP 200) and its page holds the text the card shows.
// The daily content: the ayah of the day (data/daily-ayat.json), the hadith of the day (the pool of
// worker/src/config/hadith-day.json, by data/processed/hadith-day.sql, without its long and excluded seqs), «من أقوال
// السلف» (data/salaf-daily.json, with each new card's chain proofs) and «اسم من أسماء الله» (data/names-daily.json and
// data/names-enriched.json: their ayat, hadiths, duas and quoted scholars).
//   node scripts/daily/daily-links.mjs            list the links and check them (writes data/daily-links.json)
//   node scripts/daily/daily-links.mjs --list     the list alone
//   node scripts/daily/daily-links.mjs --missing  only what the last run did not check, merged into it
// The page is read as text (tags and entities out, the Arabic marks and letter variants folded) and the text looked for
// is the card's own first words, folded the same way. Fetched politely: two at a time, a pause between, one retry.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))
const jsonl = (p) =>
  fs
    .readFileSync(path.join(ROOT, p), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))

/** Arabic folded for matching: no marks, tatweel, Quran signs or punctuation; one alef, ya and ha; one space. */
export function fold(s) {
  return String(s ?? '')
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ‌-‏]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
/** The first `n` words of a text, folded: what the page must hold. */
export const needleOf = (text, n = 7) => fold(text).split(' ').slice(0, n).join(' ')

export function dailyLinks() {
  const items = []
  const add = (kind, key, url, text, n) => items.push({ kind, key, url, needle: needleOf(text, n) })
  const quran = new Map(jsonl('data/processed/quran.jsonl').map((r) => [r.id, r]))
  const hadith = new Map(jsonl('data/processed/hadith.jsonl').filter((r) => r.lang === 'ar').map((r) => [r.id, r]))
  const heUrl = (id) => `https://hadeethenc.com/ar/browse/hadith/${id}`
  const ayah = (kind, key, id) => {
    const r = quran.get(id)
    if (r) add(kind, key, r.url, r.text_search, 5)
    else items.push({ kind, key, url: '', needle: '', missing: id })
  }
  const he = (kind, key, id) => {
    const r = hadith.get(String(id))
    if (r) add(kind, key, heUrl(id), r.hadeeth, 6)
    else items.push({ kind, key, url: heUrl(id), needle: '', missing: `hadith:${id}` })
  }

  // the ayah of the day
  for (const a of read('data/daily-ayat.json').ayat) ayah('ayah-of-day', a.id, a.id)

  // the hadith of the day: the seqs of hadith-day.sql, without the long and the excluded ones
  const day = read('worker/src/config/hadith-day.json')
  const sql = fs.readFileSync(path.join(ROOT, 'data/processed/hadith-day.sql'), 'utf8')
  const bySeq = new Map([...sql.matchAll(/WHEN '(\d+)' THEN (\d+)/g)].map((m) => [Number(m[2]), m[1]]))
  const skip = new Set([...(day.long_seq ?? []), ...(day.exclude_seq ?? [])])
  for (let s = 0; s < day.tier1_ar; s++) if (!skip.has(s) && bySeq.has(s)) he('hadith-of-day', bySeq.get(s), bySeq.get(s))

  // «من أقوال السلف»: the card's page, and each new card's proofs
  for (const c of read('data/salaf-daily.json').cards) {
    // the saying's own words (an ayah it quotes sits on the page with its reference between: checked by its own link)
    add('salaf', String(c.n), c.url, c.text.replace(/﴿[^﴾]*﴾/g, ''), 6)
    for (const p of c.chain?.narrators ?? []) add('salaf-chain', `${c.n}:${p.who}`, p.url, p.text.replace(/^[٠-٩0-9]+-\s*/, ''), 5)
    for (const p of c.chain?.also ?? []) add('salaf-chain', `${c.n}:also`, p.url, p.text, 5)
    if (c.chain?.grade) add('salaf-chain', `${c.n}:grade`, c.chain.grade.url, c.chain.grade.text, 4)
    if (c.explain?.kind === 'hadeethenc') he('salaf-explain', `${c.n}`, c.explain.id)
    if (c.explain?.kind === 'quran') ayah('salaf-explain', `${c.n}`, c.explain.id)
    if (c.explain?.kind === 'quote') add('salaf-explain', `${c.n}`, c.explain.url, c.explain.text, 6)
  }

  // «اسم من أسماء الله»: the card's ayat and hadiths, and the enriched card's quoted scholars
  for (const e of read('data/names-daily.json').entries) {
    const k = `${e.n} ${e.name}`
    for (const id of new Set([e.ayah, e.meaningAyah, e.tafsirOf].filter(Boolean))) ayah('name-ayah', `${k} ${id}`, id)
    if (e.hadith) he('name-hadith', k, e.hadith)
    for (const d of e.duas ?? []) {
      if (d.kind === 'hadith') he('name-dua', `${k} ${d.id}`, d.id)
      else if (d.kind === 'quran' || /^quran:/.test(d.id ?? '')) ayah('name-dua', `${k} ${d.id}`, d.id)
    }
  }
  const enriched = read('data/names-enriched.json').entries
  for (const [n, e] of Object.entries(enriched)) {
    for (const sec of ['meaning', 'salaf']) for (const q of e[sec] ?? []) add('name-quote', `${n} ${e.name} ${sec}`, q.url, q.text, 6)
    if (e.meaningHadith?.id) he('name-hadith', `${n} ${e.name} meaningHadith`, e.meaningHadith.id)
  }
  return items
}

async function get(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (compatible; muslim-app-link-check/1.0)', accept: 'text/html,*/*' }, signal: AbortSignal.timeout(45_000) })
      const body = r.ok ? await r.text() : ''
      return { status: r.status, body }
    } catch (e) {
      if (attempt) return { status: 0, body: '', error: String(e?.message ?? e) }
      await new Promise((ok) => setTimeout(ok, 2000))
    }
  }
}

async function check(items) {
  const byUrl = new Map()
  for (const it of items) if (it.url) (byUrl.get(it.url) ?? byUrl.set(it.url, []).get(it.url)).push(it)
  const urls = [...byUrl.keys()]
  const out = {}
  let done = 0
  async function worker() {
    for (;;) {
      const url = urls.shift()
      if (!url) return
      const r = await get(url)
      const page = r.status === 200 ? fold(r.body) : ''
      const needles = {}
      for (const it of byUrl.get(url)) if (it.needle) needles[it.needle] = page.includes(it.needle)
      out[url] = { status: r.status, needles, ...(r.error ? { error: r.error } : {}) }
      if (++done % 50 === 0) console.error(`${done}/${byUrl.size}`)
      await new Promise((ok) => setTimeout(ok, 350))
    }
  }
  await Promise.all([worker(), worker()])
  return out
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const items = dailyLinks()
  const kinds = items.reduce((m, x) => ((m[x.kind] = (m[x.kind] ?? 0) + 1), m), {})
  console.error(`${items.length} links, ${new Set(items.map((x) => x.url)).size} pages:`, kinds)
  if (!process.argv.includes('--list')) {
    // --missing: check only the pages (or texts) the last run did not, and merge them in
    const file = path.join(ROOT, 'data/daily-links.json')
    const prev = process.argv.includes('--missing') && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).results : {}
    const todo = items.filter((it) => !prev[it.url] || !(it.needle in prev[it.url].needles))
    const fresh = await check(todo)
    const results = { ...prev }
    for (const [u, r] of Object.entries(fresh)) results[u] = { ...r, needles: { ...(prev[u]?.status === 200 && r.status === 200 ? prev[u].needles : {}), ...r.needles } }
    // only what the cards show now: a page or a text no card shows any more is dropped
    const want = new Map()
    for (const it of items) if (it.url) (want.get(it.url) ?? want.set(it.url, new Set()).get(it.url)).add(it.needle)
    for (const u of Object.keys(results)) {
      if (!want.has(u)) delete results[u]
      else for (const n of Object.keys(results[u].needles)) if (!want.get(u).has(n)) delete results[u].needles[n]
    }
    const sorted = Object.fromEntries(Object.entries(results).sort(([a], [b]) => a.localeCompare(b)))
    const bad = Object.entries(results).filter(([, r]) => r.status !== 200 || Object.values(r.needles).some((v) => !v))
    fs.writeFileSync(
      path.join(ROOT, 'data/daily-links.json'),
      JSON.stringify(
        {
          _about:
            'add-on 0072-add157 §5.2: each daily card link checked by scripts/daily/daily-links.mjs: the HTTP status and, for each text the card shows from that page (its first words, folded: no marks, one alef/ya/ha), whether the page holds it. Checked in worker/test/daily-cards-0072-add157.test.ts.',
          checked_at: new Date().toISOString(),
          pages: Object.keys(results).length,
          failing: bad.length,
          results: sorted,
        },
        null,
        0,
      ) + '\n',
    )
    console.error(`checked ${Object.keys(results).length} pages, ${bad.length} failing`)
    for (const [u, r] of bad.slice(0, 40)) console.error(r.status, u, JSON.stringify(r.needles))
  }
}
