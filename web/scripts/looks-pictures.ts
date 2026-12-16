// The pictures of «التصاميم الجاهزة» (Talal 16 Dec, relay/w1/topics/talal-1216-review.md §1.2, option (c), measured the
// lightest): each ready look's page, from its top, drawn once per interface language when the app is built, kept as WebP
// in web/public/looks/<lang>/<look>.webp, with its list in web/src/v2/home/builder/pictures.json. The grid shows them as
// pictures (builder/Thumbs.tsx): no copy of the page per preview, nothing drawn while the reader scrolls. Each picture is
// in its language (add256 §4), with Makkah named in that language and one fixed day.
// A look not in the list, a look with other parts (the default's arch or crest, «تصميمي», the builder's options) or a
// language without its pictures is drawn live as before (Thumbs.tsx LiveThumb).
//   (in web/) npx vite build && npx vite preview --port <p> &   then   BASE_URL=http://localhost:<p> npx tsx scripts/looks-pictures.ts
// Under the web lock (the skill heavy-locks). Draw them again whenever the home's code changes: the memory gate
// (scripts/ios-memory-gate.sh) checks the fingerprint (looks-pictures-hash.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { LANGS } from '../src/i18n'
import { HOME_LOOKS, NEW_LOOKS } from '../src/v2/home/sky/look'
import { lookOf } from '../src/v2/home/sections/registry'
import { MANIFEST, sourcesHash } from './looks-pictures-hash.mjs'

const BASE = process.env.BASE_URL ?? ''
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+/.test(BASE)) throw new Error('BASE_URL: a local preview of this build (vite preview)')
const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(WEB, 'public/looks')
// the picture: the board's 430 wide, 1.5 times as tall (the tallest preview that takes a picture, «مظهر يومك»'s 58×86,
// shows 1.48; the builder's are drawn live), at the grid's 144 drawn three times: 432 × 648
const W = 430
const H = 645
const DPR = 432 / 430
const DAY = '2026-12-16T09:10:00+03:00'
const looks = HOME_LOOKS.filter((l) => (NEW_LOOKS as readonly string[]).includes(l))
const only = process.env.LANGS ? process.env.LANGS.split(',') : null
const langs = LANGS.map((l) => l.code).filter((c) => !only || only.includes(c))

// Makkah (public/geo/cities.json row 303) in each language: the list's own Arabic, GeoNames' name, else its Latin name
const cities = JSON.parse(fs.readFileSync(path.join(WEB, 'public/geo/cities.json'), 'utf8')) as { rows: [string, string | 0, number, number][] }
const MAKKAH = cities.rows.findIndex((r) => r[0] === 'Makkah')
const makkah = (lang: string) => {
  const row = cities.rows[MAKKAH]
  if (lang === 'ar') return String(row[1])
  const f = path.join(WEB, `public/geo/names/${lang}.json`)
  const n = fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as { names: Record<string, string> }).names[String(MAKKAH)] : undefined
  return n ?? row[0]
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  let bytes = 0
  if (!only) fs.rmSync(OUT, { recursive: true, force: true })
  for (const lang of langs) {
    fs.mkdirSync(path.join(OUT, lang), { recursive: true })
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true, locale: lang })
    for (const look of looks) {
      const page = await ctx.newPage()
      await page.clock.install({ time: new Date(DAY) })
      await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
      await page.route('**/api/**', (r) => r.abort())
      const place = { lat: 21.427, lng: 39.826, timeZone: 'Asia/Riyadh', source: 'city', name: makkah(lang) }
      await page.addInitScript(
        ([lang, look, place]) => {
          localStorage.setItem('muslim.welcome.v1', '1')
          localStorage.setItem('muslim.place.v1', JSON.stringify(place))
          localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, look }))
        },
        [lang, look, place] as const,
      )
      await page.goto(`${BASE}/?lang=${lang}`)
      await page.locator('[data-testid=mihrab-home]').waitFor({ timeout: 30_000 })
      await page.clock.runFor(4500)
      await page.locator('[data-testid=mihrab-home]:not(.is-loading)').waitFor({ timeout: 30_000 })
      await page.evaluate(() => document.fonts.ready)
      // the page alone, as a preview draws it: not the app's tab bar over it
      await page.addStyleTag({ content: '.v2-nav { display: none !important; }' })
      await page.clock.runFor(1500)
      const png = await page.screenshot({ clip: { x: 0, y: 0, width: W, height: H }, animations: 'disabled', caret: 'hide' })
      const webp = await page.evaluate(async (b64) => {
        const img = new Image()
        img.src = `data:image/png;base64,${b64}`
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.naturalWidth
        c.height = img.naturalHeight
        c.getContext('2d')!.drawImage(img, 0, 0)
        return c.toDataURL('image/webp', 0.75).split(',')[1]
      }, png.toString('base64'))
      const buf = Buffer.from(webp, 'base64')
      fs.writeFileSync(path.join(OUT, lang, `${look}.webp`), buf)
      bytes += buf.length
      await page.close()
    }
    await ctx.close()
    console.log(`looks-pictures: ${lang} done`)
  }
  await browser.close()
  const all = LANGS.map((l) => l.code).filter((c) => looks.every((k) => fs.existsSync(path.join(OUT, c, `${k}.webp`))))
  const manifest = {
    _about: 'The pictures of «التصاميم الجاهزة» (Talal 16 Dec §1.2 option (c)): web/public/looks/<lang>/<look>.webp, drawn by web/scripts/looks-pictures.ts from the code whose fingerprint is `sources` (looks-pictures-hash.mjs); `looks` each look’s parts when drawn (a look drawn with other parts is drawn live).',
    sources: sourcesHash(),
    day: DAY,
    size: [Math.round(W * DPR), Math.round(H * DPR)],
    langs: all,
    looks: Object.fromEntries(looks.map((l) => [l, Object.values(lookOf(l).skins).join(',')])),
  }
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n')
  console.log(`looks-pictures: ${langs.length} languages × ${looks.length} looks, ${bytes} bytes; ${MANIFEST}`)
}
void main()
