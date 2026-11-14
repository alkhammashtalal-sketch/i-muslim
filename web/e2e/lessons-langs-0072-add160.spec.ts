import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import data from '../src/lessons/wudu-data.json' with { type: 'json' }
import prayer from '../src/lessons/prayer-data.json' with { type: 'json' }
import { HAVE_DATA, loadRows, noSideScroll, pageErrors, rowText } from './lesson-helpers'
// Our server's routes only (/api/… at the root): on vite dev a glob «**/api/**» also caught the app's own modules
// under /src/api/ and the page never started (release 1.3's e2e pass).
const API = /^https?:\/\/[^/]+\/api\//

// The wudu lesson in Urdu, Turkish and Swahili with its ayah and hadiths in the reader's language (add-on 0072-add160
// §أ6; CLAUDE.md §1, the first rule): every step, our server's routes answered from data/processed in the Worker's
// shape (GET /api/hadith/:id?lang=, GET /api/passage/:id?ml=). Held on the page:
//   - the ayah's meaning is the language's QuranEnc row as the Mushaf reader shows it, with its translator, edition
//     and link, and Sahih International is not shown;
//   - each hadith with a HadeethEnc translation in the language shows it whole, once in the step, byte for byte, with
//     its own source line and link, and the English cut of its text is gone; a hadith without one keeps today's English
//     (web/src/lessons/langs/<code>.json counts it, a barrier);
//   - every Arabic excerpt, grade and takhrij is its row's own bytes, cut where the review page cut it.
//   npx vite preview --port <port> && BASE_URL=http://localhost:<port> npx playwright test e2e/lessons-langs-0072-add160.spec.ts --project=mobile
// On a preview of the build, as the other lesson specs: the lesson page is served under the app's CSP, which refuses the
// dev server's inline scripts (gate-web.yml runs a spec on vite preview when its header names it).
// SHOTS=<dir> also saves the cards of steps 1 and 2.
test.use({ serviceWorkers: 'block' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(!HAVE_DATA, 'the texts come from our server by id: answered here from data/processed, outside git')
test.skip(({ isMobile }) => !isMobile, 'one project: 390 wide')

type Row = Record<string, unknown>
type Item = { shown: string; key?: string; version?: string; translator?: string }
const PROCESSED = path.resolve(import.meta.dirname, '../../data/processed')
const LANGS = ['ur', 'tr', 'sw'] as const
const files = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../src/lessons/langs/${l}.json`), 'utf8')) as { ayat: Record<string, Item>; hadith: Record<string, Item> }]))
const ids = new Set(Object.keys(data.hadith))
const prayerIds = new Set(Object.keys(prayer.hadith))
const ayat = new Set(['quran:5:6', ...Object.keys(prayer.quran)])

// the rows of the three languages (and Arabic and English) for the lesson's hadiths, and the ayah's meanings
const rows = new Map<string, Row>()
function readRows() {
  if (rows.size) return
  const want = new Set<string>(['ar', 'en', ...LANGS])
  for (const line of fs.readFileSync(path.join(PROCESSED, 'hadith.jsonl'), 'utf8').split('\n')) {
    const m = line.slice(0, 200).match(/"lang": ?"([a-z]+)".*?"id": ?"(\d+)"/)
    if (m && want.has(m[1]) && (ids.has(m[2]) || prayerIds.has(m[2]))) rows.set(`${m[2]}:${m[1]}`, JSON.parse(line))
  }
  for (const f of ['meanings.jsonl', 'meanings-add60.jsonl', 'meanings-add158.jsonl'])
    for (const line of fs.readFileSync(path.join(PROCESSED, f), 'utf8').split('\n')) {
      const m = line.match(/"sura": ?(\d+), ?"aya": ?(\d+)/)
      if (!m || !ayat.has(`quran:${m[1]}:${m[2]}`)) continue
      const r = JSON.parse(line)
      if (want.has(r.lang)) rows.set(`quran:${r.sura}:${r.aya}:${r.lang}`, r)
    }
  for (const line of fs.readFileSync(path.join(PROCESSED, 'quran.jsonl'), 'utf8').split('\n'))
    if (ayat.has(line.match(/^\{"id": ?"(quran:\d+:\d+)"/)?.[1] ?? '')) rows.set(JSON.parse(line).id, JSON.parse(line))
}
const hadithOut = (r: Row) => ({
  id: r.id, lang: r.lang, title: r.title, text: r.hadeeth, intro: r.hadeeth_intro, attribution: r.attribution, grade: r.grade, explanation: r.explanation,
  hints: ((r.hints as string[]) ?? []).filter((x) => typeof x === 'string' && x.trim()),
  words: ((r.words_meanings as Row[]) ?? []).filter((w) => w && typeof w.word === 'string'),
  reference: r.reference, categories: r.categories, class: r.class, tier: r.tier, version: r.version, mawquf: !!r.mawquf,
  url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
})
const meaningOut = (r: Row) => ({ lang: r.lang, text: r.text, translator: r.translator, ...(r.source_key ? { version: r.version ?? null, footnotes: r.footnotes ?? null, source_key: r.source_key } : {}) })
const CSP = (fs.readFileSync(path.resolve(import.meta.dirname, '../public/_headers'), 'utf8').match(/Content-Security-Policy: (.*)/)?.[1] ?? '')
  .split(';')
  .map((x) => x.trim())
  .filter((x) => x && x !== 'upgrade-insecure-requests')
  .join('; ')

async function open(page: Page, lang: string, step: number, w: { errors: string[]; outside: string[] }, lesson = 'wudu', more = '') {
  // nothing leaves the page: our server's routes are answered here, any other address is refused
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => (w.outside.push(r.request().url()), r.abort()))
  await page.route(API, (r) => r.fulfill({ status: 404, json: { ok: false } }))
  await page.route('**/api/hadith/*', (r) => {
    const u = new URL(r.request().url())
    const id = u.pathname.split('/').pop()!
    const l = u.searchParams.get('lang') ?? 'ar'
    const ar = rows.get(`${id}:ar`)
    const tr = l !== 'ar' ? rows.get(`${id}:${l}`) : undefined
    return ar ? r.fulfill({ json: { ar: hadithOut(ar), ...(tr ? { tr: hadithOut(tr) } : {}) } }) : r.fulfill({ status: 404, json: { ok: false } })
  })
  await page.route('**/api/passage/*', (r) => {
    const u = new URL(r.request().url())
    const id = decodeURIComponent(u.pathname.split('/').pop()!)
    const q = rows.get(id)
    if (!q) return r.fulfill({ status: 404, json: { ok: false } })
    const ml = u.searchParams.get('ml')
    const m = ml ? rows.get(`${id}:${ml}`) : undefined
    const p = { id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true, tafsir: [{ key: 'muyassar', name: 'التفسير الميسر', text: q.muyassar, paragraphs: [q.muyassar], ref: '', url: '' }] }
    return r.fulfill({ json: m ? { ...p, meaning: meaningOut(m) } : p })
  })
  await page.route(
    (u) => u.pathname.startsWith('/today/lesson/'),
    async (r) => {
      // the web build's CSP as Cloudflare serves it; the native build carries its own in index.html (its API elsewhere)
      const res = await r.fetch()
      const own = /http-equiv="Content-Security-Policy"/i.test(await res.text())
      await r.fulfill({ response: res, headers: own ? res.headers() : { ...res.headers(), 'content-security-policy': CSP } })
    },
  )
  page.on('console', (m) => {
    if (m.type() === 'error') w.errors.push(m.text())
  })
  page.on('pageerror', (e) => w.errors.push(e.message))
  await page.route('**/api/lessons/prayers', (r) => r.fulfill({ status: 404, json: { ok: false } })) // the approved lesson as it was
  await page.goto(`/today/lesson/${lesson}?${more}lang=${lang}&theme=light&still=1&step=${step}`)
  await expect(page.locator(`#lsn-${lesson}[data-ready="1"] .card h1`)).toBeVisible({ timeout: 20_000 })
  await expect(page.locator(`#lsn-${lesson} .lsn-pending`)).toHaveCount(0)
}

/** The hadith ids a step cites (its evidence, its «what to say», its close-up), in the data. */
function stepIds(n: number): string[] {
  const out = new Set<string>()
  const st = data.steps[n - 1] as Row
  const seek = (o: unknown) => {
    if (Array.isArray(o)) return o.forEach(seek)
    if (!o || typeof o !== 'object') return
    const x = o as Row
    if (typeof x.id === 'string' && ids.has(x.id)) out.add(x.id)
    Object.values(x).forEach(seek)
  }
  seek(st)
  if (st.feet) seek((data.feet as Record<string, unknown>)[st.feet as string])
  return [...out]
}

for (const lang of LANGS)
  test(`wudu in ${lang}: the ayah and the hadiths in the reader’s language where our data has them`, async ({ page }) => {
    test.setTimeout(240_000)
    readRows()
    loadRows(data)
    const F = files[lang]
    const w = { errors: [] as string[], outside: [] as string[] }
    let human = 0, english = 0, arabic = 0
    for (let n = 1; n <= data.steps.length; n++) {
      if (n === 1) await open(page, lang, n, w)
      else {
        await page.goto(`/today/lesson/wudu?lang=${lang}&theme=light&still=1&step=${n}`)
        await expect(page.locator('#lsn-wudu[data-ready="1"] .card h1')).toBeVisible()
        await expect(page.locator('#lsn-wudu .lsn-pending')).toHaveCount(0)
      }
      const card = page.locator('#lsn-wudu .card')
      // each reader-language text is our row of the language, byte for byte
      const shown = await card.locator('.rl-text').evaluateAll((els) => els.map((e) => ({ ref: (e as HTMLElement).dataset.ref!, lang: (e as HTMLElement).dataset.lang!, field: (e as HTMLElement).dataset.field!, dir: e.getAttribute('dir'), text: e.textContent ?? '' })))
      for (const s of shown) {
        expect(s.lang, s.ref).toBe(lang)
        expect(s.dir, s.ref).toBe(lang === 'ur' ? 'rtl' : 'ltr')
        const want = s.ref.startsWith('hadith:') ? rows.get(`${s.ref.slice(7)}:${lang}`)?.hadeeth : rows.get(`${s.ref}:${lang}`)?.text
        expect(Buffer.from(s.text), `${lang} step ${n} ${s.ref}`).toEqual(Buffer.from(String(want ?? '\u0000missing')))
      }
      // each hadith of the step: whole in the language once (its English text cut gone), or today's English
      for (const id of stepIds(n)) {
        const tr = card.locator(`.rl-text[data-ref="hadith:${id}"]`)
        const enText = card.locator(`[data-ref="hadith:${id}"][data-lang="en"][data-field="hadeeth"]`)
        if (F.hadith[id].shown === lang) {
          await expect(tr, `${lang} step ${n} ${id}`).toHaveCount(1)
          await expect(enText, `${lang} step ${n} ${id}`).toHaveCount(0)
          const link = tr.locator('xpath=..').locator('.src a')
          await expect(link).toHaveAttribute('href', `https://hadeethenc.com/${lang}/browse/hadith/${id}`)
          await expect(tr.locator('xpath=..').locator('.src span').first()).toContainText(String(F.hadith[id].version))
          human++
        } else {
          await expect(tr, `${lang} step ${n} ${id}`).toHaveCount(0)
          if (F.hadith[id].shown === 'en') english++
          else arabic++
        }
      }
      // the ayah: the language's meaning with its translator and edition, no Sahih International
      if (await card.locator('[data-ref="quran:5:6"][data-field="text"]').count()) {
        const A = F.ayat['quran:5:6']
        expect(A.shown).toBe(lang)
        const block = card.locator('.rl-meaning')
        await expect(block.locator('.part-label')).toContainText(String(A.translator))
        await expect(block.locator('.src a')).toHaveAttribute('href', new RegExp(`/browse/${A.key}$`))
        await expect(block.locator('.src a')).toContainText(String(A.version))
        await expect(card.locator('[data-ref="quran:5:6"][data-field="text_en"]')).toHaveCount(0)
      }
      // the Arabic (and the English kept) as before: each its row's bytes, cut where the review page cut it
      const kept = await card.locator('[data-ref^="hadith:"][data-field]:not(.rl-text), [data-ref^="quran:"][data-field]:not(.rl-text)').evaluateAll((els) =>
        els.map((e) => {
          const d = (e as HTMLElement).dataset
          return { ref: d.ref!, lang: d.lang ?? 'ar', field: d.field!, index: d.index ?? null, start: d.start ?? null, end: d.end ?? null, kind: d.kind, text: e.textContent ?? '' }
        }),
      )
      for (const t of kept) {
        if (t.field === 'translit') continue
        const rid = t.ref.startsWith('hadith:') ? t.ref.slice(7) : t.ref
        const want = rowText(rid, t.lang, t.field, t.index == null ? null : Number(t.index), t.kind === 'excerpt' ? Number(t.start) : null, t.kind === 'excerpt' ? Number(t.end) : null)
        expect(Buffer.from(t.text), `${lang} step ${n} ${t.ref} ${t.lang} ${t.field}`).toEqual(Buffer.from(want ?? '\u0000missing'))
      }
      await noSideScroll(page)
      // SHOTS=<dir>: the step's card, to look at
      if (process.env.SHOTS && [1, 2].includes(n)) await card.screenshot({ path: path.join(process.env.SHOTS, `lessons-langs-${lang}-wudu-${n}.png`) })
    }
    expect(human).toBeGreaterThan(0)
    if (lang === 'sw') expect(english).toBeGreaterThan(0) // Swahili lacks some of the lesson's hadiths: they stay English, counted
    expect(arabic + english + human).toBeGreaterThan(10)
    expect(pageErrors(w as never)).toEqual([])
    expect(w.outside).toEqual([])
  })

test('the prayer lesson in Turkish: al-Fatiha and al-Ikhlas with the Mushaf reader’s meanings, no Sahih International', async ({ page }) => {
  test.setTimeout(240_000)
  readRows()
  const F = files.tr
  const w = { errors: [] as string[], outside: [] as string[] }
  const seen = new Set<string>()
  // the Fajr prayer, step by step, until its recitation steps have shown al-Fatiha and al-Ikhlas
  for (let n = 1; n <= 30 && !(seen.has('quran:1:7') && seen.has('quran:112:4')); n++) {
    if (n === 1) await open(page, 'tr', n, w, 'prayer', 'prayer=fajr&')
    else {
      await page.goto(`/today/lesson/prayer?prayer=fajr&lang=tr&theme=light&still=1&step=${n}`)
      await expect(page.locator('#lsn-prayer[data-ready="1"] .card h1')).toBeVisible()
      await expect(page.locator('#lsn-prayer .lsn-pending')).toHaveCount(0)
    }
    const card = page.locator('#lsn-prayer .card')
    const list = await card.locator('.ayah[data-id]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id!))
    if (!list.length) continue
    for (const q of list) {
      seen.add(q)
      const line = card.locator(`.ayah[data-id="${q}"] .rl-text[data-field="meaning"]`)
      await expect(line, q).toHaveCount(1)
      expect(Buffer.from((await line.textContent()) ?? ''), q).toEqual(Buffer.from(String(rows.get(`${q}:tr`)!.text)))
      await expect(card.locator(`.ayah[data-id="${q}"] [data-field="text_en"]`), q).toHaveCount(0)
    }
    await expect(card.locator('.rl-credit').first()).toContainText(String(F.ayat[list[0]].translator))
    await expect(card.locator('.rl-credit a').first()).toHaveAttribute('href', `https://quranenc.com/tr/browse/${F.ayat[list[0]].key}`)
    await expect(card.getByText('Meaning: Sahih International, quran.ksu.edu.sa')).toHaveCount(0)
    await noSideScroll(page)
  }
  expect([...seen].sort()).toEqual(Object.keys(prayer.quran).sort())
  expect(pageErrors(w as never)).toEqual([])
  expect(w.outside).toEqual([])
})
