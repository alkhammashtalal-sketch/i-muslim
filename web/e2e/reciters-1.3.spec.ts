import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import more from '../src/config/recitation-more.json' with { type: 'json' }
import names from '../src/config/reciter-names.json' with { type: 'json' }
import { RECITATION } from '../src/quran/recitation-strings'
import { fakeRecitation } from './helpers/fake-recitation'
import { noTip } from './helpers/no-tip'
import { textView } from './helpers/text-view'
import { closeSheet, openCredit, openOptions } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// The reciters the reader lacked (add-on 0072-add160 §ب3): al-Shuraim and al-Minshawi heard ayah by ayah like the
// reciters before them, at 390 in Arabic and English; a sura mp3quran has in a voice with no timing that passed the
// checks, heard as a whole sura only, labelled, with no ayah lit; the default unchanged. Runs on a plain web build (vite
// build + vite preview): the reader's API is answered here from data/processed/quran.jsonl (the text as stored), and
// nothing real is fetched from mp3quran (the local silent file, helpers/fake-recitation.ts).
//   cd web && BASE_URL=http://localhost:4201 npx playwright test e2e/reciters-1.3.spec.ts --project=mobile
const QURAN = path.resolve(import.meta.dirname, '../../data/processed/quran.jsonl')
test.skip(!fs.existsSync(QURAN), 'needs data/processed/quran.jsonl (outside git)')
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS

type R = { read: number; name: { ar: string; en: string | null }; server: string; suras: number[]; whole?: number[] }
const RECITERS = more.reciters as R[]
const shuraim = RECITERS.find((r) => r.read === 31)!
const minshawi = RECITERS.find((r) => r.read === 112)!
// A sura heard whole only: al-Minshawi's first such sura (mp3quran's timing of it does not pass the checks).
const WHOLE = minshawi.whole![0]
type Row = { id: string; kind: string; sura: number; aya: number; page: number; sura_name: string; ref: string; url: string; text: string }
const SURAS = [1, WHOLE]
const rows: Row[] = fs.existsSync(QURAN)
  ? fs.readFileSync(QURAN, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Row).filter((r) => r.kind === 'ayah' && SURAS.includes(r.sura))
  : []

/** The reader's API for the suras of this spec, from the data as stored. */
async function readerApi(page: Page) {
  await page.route(/\/api\/suras$/, (r) =>
    r.fulfill({ json: SURAS.map((n) => ({ n, name: rows.find((x) => x.sura === n)!.sura_name, ayat: rows.filter((x) => x.sura === n).length, page: rows.find((x) => x.sura === n)!.page })) }),
  )
  await page.route(/\/api\/sura\/(\d+)/, (r) => {
    const n = Number(new URL(r.request().url()).pathname.split('/').pop())
    const ayat = rows.filter((x) => x.sura === n)
    if (!ayat.length) return r.fulfill({ status: 404, json: {} })
    return r.fulfill({ json: { n, name: ayat[0].sura_name, basmala: null, ayat: ayat.map((a) => ({ aya: a.aya, id: a.id, text: a.text, page: a.page })) } })
  })
  await page.route(/\/api\/(explain|mukhtasar|reviewed|asbab|qf|passage)/, (r) => r.fulfill({ status: 404, json: {} }))
}
const choose = (page: Page, read: number) => page.addInitScript((id) => localStorage.setItem('imuslim.reciter.v1', String(id)), read)
const folder = (server: string) => new URL(server).pathname
const nameIn = (r: R, lang: 'ar' | 'en') => (lang === 'ar' ? r.name.ar : ((names.names as Record<string, Record<string, string>>).en?.[String(r.read)] ?? r.name.en))

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await noTip(page)
  await textView(page)
  await readerApi(page)
})

for (const lang of ['ar', 'en'] as const)
  for (const r of [shuraim, minshawi])
    test(`${lang}: ${r.name.en} ayah by ayah on al-Fatiha, his recording from mp3quran, his name in the credit`, async ({ page }) => {
      const mp3 = await fakeRecitation(page, { timing: () => Array.from({ length: 7 }, (_, i): [number, number, number] => [i + 1, 300 + i * 900, 1200 + i * 900]) })
      const timings: string[] = []
      page.on('request', (q) => {
        if (/\/recitation\/\d+\/\d+\.json$/.test(q.url())) timings.push(new URL(q.url()).pathname)
      })
      await choose(page, r.read)
      await page.goto(`/quran/1?lang=${lang}`)
      const t = RECITATION[lang]
      const credit = lang === 'ar' ? `التلاوة بصوت ${nameIn(r, lang)} · موقع إم بي ثري قرآن` : `Recited by ${nameIn(r, lang)} · mp3quran.net`
      await expect(await openCredit(page)).toHaveText(credit)
      await closeSheet(page)
      await expect(page.getByTestId('listen-whole')).toHaveCount(0)
      await page.locator('.listen-bar .listen-main').click()
      // The ayat lit one after another as the timing says, as for the reciters before.
      await expect(page.locator('#a-2.is-reciting')).toBeVisible({ timeout: 10_000 })
      await expect(page.locator('#a-3.is-reciting')).toBeVisible({ timeout: 10_000 })
      expect(timings).toContain(`/recitation/${r.read}/1.json`)
      expect(mp3.some((u) => u.includes(`${folder(r.server)}001.mp3`))).toBe(true)
      await expect(page.locator('.listen-bar .listen-main')).toHaveAccessibleName(t.pause)
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `ayah-${r.read}-${lang}.png`) })
      await page.locator('.listen-bar .listen-stop').click()
      await expect(page.locator('.is-reciting')).toHaveCount(0)
    })

for (const lang of ['ar', 'en'] as const)
  test(`${lang}: a sura with no checked timing in al-Minshawi's voice is heard whole, labelled, no ayah lit`, async ({ page }) => {
    const mp3 = await fakeRecitation(page)
    const timings: string[] = []
    page.on('request', (q) => {
      if (/\/recitation\/\d+\/\d+\.json$/.test(q.url())) timings.push(new URL(q.url()).pathname)
    })
    await choose(page, minshawi.read)
    await page.goto(`/quran/${WHOLE}?lang=${lang}`)
    await expect(page.getByTestId('listen-whole')).toHaveText(RECITATION[lang].wholeOnly)
    // The ayah options are not offered for it.
    await expect((await openOptions(page)).getByTestId('open-repeat')).toHaveCount(0)
    await closeSheet(page)
    await page.locator('.listen-bar .listen-main').click()
    await expect(page.locator('.listen-bar .listen-main')).toHaveAccessibleName(RECITATION[lang].pause)
    await expect.poll(() => mp3.some((u) => u.includes(`${folder(minshawi.server)}${String(WHOLE).padStart(3, '0')}.mp3`))).toBe(true)
    await expect(page.locator('.is-reciting')).toHaveCount(0)
    // No timing is asked for a sura heard whole (none is made up).
    expect(timings.filter((u) => u.startsWith(`/recitation/${minshawi.read}/`))).toEqual([])
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `whole-${WHOLE}-${lang}.png`) })
    await page.locator('.listen-bar .listen-stop').click()
  })

test('the default is al-Sudais for whoever changes nothing', async ({ page }) => {
  await fakeRecitation(page)
  await page.goto('/quran/1?lang=ar')
  await expect(await openCredit(page)).toHaveText('التلاوة بصوت عبدالرحمن السديس · موقع إم بي ثري قرآن')
})

for (const lang of ['ar', 'en'] as const)
  test(`${lang}: «القرّاء» lists the new reciters, al-Minshawi with his photo, the whole-sura ones in their own labelled group`, async ({ page }) => {
    await fakeRecitation(page)
    await page.goto(`/quran/reciters?lang=${lang}`)
    const all = page.locator('section[aria-labelledby="rec-all"]')
    await expect(all.locator('.rd-reciter', { hasText: nameIn(shuraim, lang) })).toHaveCount(1)
    const m = all.locator('.rd-reciter', { hasText: nameIn(minshawi, lang) })
    await expect(m.locator('.rd-avatar.has-photo img')).toHaveCount(1)
    await expect.poll(() => m.locator('img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(336)
    const whole = page.getByTestId('reciters-whole')
    await expect(whole.locator('h2')).toHaveText(RECITATION[lang].wholeGroup)
    const n = RECITERS.filter((x) => !x.suras.length).length
    await expect(whole.locator('.rd-reciter')).toHaveCount(n)
    await expect(whole.locator('.rd-reciter').first()).toContainText(RECITATION[lang].wholeOnly)
    // Choosing one: the sura page offers its whole sura, labelled.
    await whole.locator('.rd-reciter-pick').first().click()
    await page.goto(`/quran/1?lang=${lang}`)
    await expect(page.getByTestId('listen-whole')).toHaveText(RECITATION[lang].wholeOnly)
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `reciters-${lang}.png`), fullPage: false })
  })
