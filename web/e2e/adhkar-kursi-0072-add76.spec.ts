import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Add-on 0072-add76 §3: ayat al-kursi in «أذكار الصباح» and «أذكار المساء», under a «في المسألة خلاف» box (rule 11).
// data/ayat-alkursi.json is «pending» (its two hadiths could not be gathered on 1 November), so a plain build shows no
// card; a build made with VITE_KURSI_PREVIEW=stub shows the card with its texts' places («—») for the design check.
// Runs on a web build (vite build + preview) with /api mocked from data/processed:
//   cd web && BASE_URL=http://localhost:5251 npx playwright test e2e/adhkar-kursi-0072-add76.spec.ts --project=mobile
//   (KURSI_PREVIEW=1 against a VITE_KURSI_PREVIEW=stub build; SHOTS=dir saves the card in ar and en.)
const ROOT = path.resolve(import.meta.dirname, '../..')
const QURAN = path.join(ROOT, 'data/processed/quran.jsonl')
const HADITH = path.join(ROOT, 'data/processed/hadith.jsonl')
test.skip(!fs.existsSync(QURAN) || !fs.existsSync(HADITH), 'needs data/processed (quran.jsonl, hadith.jsonl), outside git')
test.use({ serviceWorkers: 'block' })
const PREVIEW = process.env.KURSI_PREVIEW === '1'
const SHOTS = process.env.SHOTS
const SURAS = [2, 112, 113, 114]
const KURSI = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ayat-alkursi.json'), 'utf8')) as { status: string }

type Row = { id: string; sura: number; aya: number; page: number; sura_name: string; text: string; text_en?: string }
const rows: Row[] = fs.existsSync(QURAN)
  ? fs
      .readFileSync(QURAN, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as Row)
      .filter((r) => SURAS.includes(r.sura))
  : []
type H = { id: string; lang: string; title: string; hadeeth: string; grade: string; attribution: string; tier?: string; version?: string }
const hadiths: H[] = []
if (fs.existsSync(HADITH))
  for (const l of fs.readFileSync(HADITH, 'utf8').split('\n')) {
    if (!l.includes('"lang":"ar"') || !/"id":"(3008|5490|6082|6093|6274|65260)"/.test(l)) continue
    hadiths.push(JSON.parse(l) as H)
  }
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }

async function api(page: Page) {
  await page.route(/\/api\/adhkar\/301/, (r) =>
    r.fulfill({
      json: {
        category: '301',
        items: hadiths.map((h) => ({ id: h.id, title: h.title, text: h.hadeeth, grade: h.grade, attribution: h.attribution, tier: h.tier ?? '1', version: h.version ?? null, highlights: [] })),
      },
    }),
  )
  await page.route(/\/api\/suras$/, (r) =>
    r.fulfill({ json: SURAS.map((n) => ({ n, name: rows.find((x) => x.sura === n)!.sura_name, ayat: rows.filter((x) => x.sura === n).length, page: rows.find((x) => x.sura === n)!.page })) }),
  )
  await page.route(/\/api\/sura\/(\d+)/, (r) => {
    const n = Number(new URL(r.request().url()).pathname.split('/').pop())
    const ayat = rows.filter((x) => x.sura === n)
    return r.fulfill({ json: { n, name: ayat[0].sura_name, basmala: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', ayat: ayat.map((a) => ({ aya: a.aya, id: a.id, text: a.text, page: a.page, text_en: a.text_en })) } })
  })
  await page.route(/\/api\/(explain|mukhtasar|reviewed|asbab|qf|passage)/, (r) => r.fulfill({ status: 404, json: {} }))
}
const open = async (page: Page, part: 'morning' | 'evening', lang = 'ar') => {
  await page.addInitScript((p) => localStorage.setItem('muslim.place.v1', JSON.stringify(p)), RIYADH)
  await api(page)
  await page.goto(`/today/adhkar?lang=${lang}&part=${part}`)
  await expect(page.locator('[data-hadith="6082"]')).toBeVisible()
}
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  // Tall enough for the whole card above the floating bar, so the shot is the card whole.
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 2400 })
  const card = page.getByTestId('kursi-card')
  await card.evaluate((e) => e.scrollIntoView({ block: 'start' }))
  await page.waitForTimeout(400)
  await card.screenshot({ path: path.join(SHOTS, name) })
}

test.describe('a plain build', () => {
  test.skip(PREVIEW, 'the VITE_KURSI_PREVIEW=stub build shows the card')
  test('no card while data/ayat-alkursi.json is pending: nothing without its texts (rule 3)', async ({ page }) => {
    expect(KURSI.status).toBe('pending')
    for (const part of ['morning', 'evening'] as const) {
      await open(page, part)
      await expect(page.getByTestId('kursi-card')).toHaveCount(0)
    }
  })
})

test.describe('the design-check build', () => {
  test.skip(!PREVIEW, 'needs a VITE_KURSI_PREVIEW=stub build and KURSI_PREVIEW=1')
  for (const part of ['morning', 'evening'] as const)
    test(`${part}: the card before the three Quls, 2:255 letter for letter, and the box`, async ({ page }) => {
      await open(page, part)
      const card = page.getByTestId('kursi-card')
      await expect(card).toHaveCount(1)
      // Its place: right before the card of 6082 (al-Ikhlas and al-Mu'awwidhatayn).
      const order = await page.locator('main section.tool-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid') ?? e.getAttribute('data-hadith')))
      expect(order[order.indexOf('6082') - 1]).toBe('kursi-card')
      await expect(card.locator('.dhikr-intro')).toHaveText(part === 'morning' ? 'تقرأ في الصباح:' : 'تقرأ في المساء:')
      // The ayah is the source's text exactly, the marker left out.
      const ayah = card.locator('[data-sura="2"] [data-aya="255"]')
      await expect(ayah).toBeVisible()
      const got = await ayah.evaluate((e) => {
        const c = e.cloneNode(true) as HTMLElement
        c.querySelectorAll('.mkp, .ayah-num').forEach((x) => x.remove())
        return (c.textContent ?? '').replace(/ /g, ' ').trim()
      })
      expect(got).toBe(rows.find((r) => r.sura === 2 && r.aya === 255)!.text.trim())
      await expect(card.locator('[data-sura="2"] [data-aya]')).toHaveCount(1)
      // The box: Talal's title, rule 11's sentence, the two texts' places, the referral; no choice and no names of ours.
      const box = card.getByTestId('kursi-khilaf')
      await expect(box.locator('.kursi-badge')).toHaveText('في المسألة خلاف')
      await expect(box.locator('.kursi-fixed')).toHaveText('هذه المسألة فيها أكثر من قول عند أهل العلم')
      await expect(box.getByTestId('kursi-ev-evening-jinn')).toContainText('الدرر السنية')
      await expect(box.getByTestId('kursi-ev-sleep-bukhari')).toContainText('موسوعة الأحاديث')
      await expect(box.getByTestId('kursi-scholar')).toHaveCount(0)
      await expect(box.getByTestId('kursi-referral')).toHaveAttribute('href', 'https://www.alifta.gov.sa')
      for (const n of ['أبي بن كعب', 'أُبي', 'هريرة', 'ابن باز']) await expect(box).not.toContainText(n)
      await shot(page, `kursi-${part}-ar.png`)
    })

  test('in English: the box in English, the ayah in Arabic', async ({ page }) => {
    await open(page, 'morning', 'en')
    const card = page.getByTestId('kursi-card')
    await expect(card.locator('.dhikr-intro')).toHaveText('In the morning, recite:')
    await expect(card.getByTestId('kursi-khilaf').locator('.kursi-badge')).toHaveText('A disputed matter')
    await expect(card.getByTestId('kursi-khilaf').locator('.kursi-fixed')).toHaveText('Scholars hold more than one view on this matter')
    await expect(card.locator('.dhikr-quran')).toHaveAttribute('lang', 'ar')
    await shot(page, 'kursi-morning-en.png')
  })
})
