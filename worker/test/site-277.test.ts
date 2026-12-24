// Add-on 0072-add277 (the site raised on itself): what the site says of the app is the app's own code, written in by
// site/scripts/site-build.mjs, and the files on disk are exactly what that build writes. The page's behaviour is
// driven in web/e2e-site/site277.spec.ts.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { INTERFACE_LANGS } from '../../shared/langs'
import { STYLES } from '../../web/src/v2/cards/model'
import { MUEZZINS } from '../../web/src/native/adhan-prefs'
import { SUHOOR_TEXT } from '../../web/src/native/suhoor-strings'
// @ts-expect-error a plain ES module without types
import { build, SITE } from '../../site/scripts/site-build.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PUBLIC = path.join(ROOT, 'site/public')
const sha = (b: Buffer | string) => crypto.createHash('sha256').update(b).digest('hex')

describe('site-build (add-on 0072-add277 §1.6, ج11, ج12)', async () => {
  const { files, facts, T } = (await build()) as { files: Record<string, Buffer | string>; facts: Record<string, unknown> & { designs: string[]; langs: string[]; books: number; muezzins: { key: string; opening: string[]; fajr: string[] }[]; play: string | null }; T: Record<string, Record<string, unknown>> }

  it('every file it writes is on disk as it writes it (run `node site/scripts/site-build.mjs` after a change)', () => {
    const stale = Object.entries(files).filter(([f, b]) => !fs.existsSync(path.join(PUBLIC, f)) || sha(fs.readFileSync(path.join(PUBLIC, f))) !== sha(Buffer.isBuffer(b) ? b : Buffer.from(b)))
    expect(stale.map(([f]) => f)).toEqual([])
  })

  it('the numbers are the app’s: 32 languages, the library’s books, 23 designs in the picker’s order, the approved muezzins', () => {
    expect(facts.langs).toEqual([...INTERFACE_LANGS])
    expect(facts.langs).toHaveLength(32)
    expect(facts.designs).toEqual(STYLES)
    expect(facts.designs).toHaveLength(23)
    expect(facts.books).toBe(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/library.json'), 'utf8')).books.length)
    // the muezzins the app offers with both short clips approved: Doha and the five of decision 425; Egypt not approved
    expect(facts.muezzins.map((m) => m.key)).toEqual(MUEZZINS.filter((z) => z !== 'egypt'))
    // the site's own list of full languages is the app's
    const js = fs.readFileSync(path.join(PUBLIC, 'app.js'), 'utf8')
    expect(JSON.parse(js.match(/var FULL = (\[[^\]]+\]);/)![1])).toEqual([...INTERFACE_LANGS])
    // the Play Store: its one switch is set (20 Dec), so the facts carry the listing link and its QR code is written
    expect(facts.play).toBe('https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim')
    expect(fs.existsSync(path.join(PUBLIC, 'img/qr-play.svg'))).toBe(true)
  })

  it('the clips are the app’s files byte for byte, each approved in its manifest, short (under 30 s)', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/sounds/manifest.json'), 'utf8')) as { sounds: { approved: boolean; files: Record<string, { path: string; sha256: string; seconds: number }> }[] }
    for (const m of facts.muezzins)
      for (const u of [...m.opening, ...m.fajr]) {
        const f = manifest.sounds.flatMap((s) => (s.approved ? Object.values(s.files) : [])).find((x) => x.path === `/sounds/${path.basename(u)}`)!
        expect(f, u).toBeTruthy()
        expect(sha(fs.readFileSync(path.join(PUBLIC, u))), u).toBe(f.sha256)
        expect(f.seconds, u).toBeLessThan(30)
      }
    // and nothing else in audio/
    expect(fs.readdirSync(path.join(PUBLIC, 'audio')).sort()).toEqual(facts.muezzins.flatMap((m) => [...m.opening, ...m.fajr].map((u) => path.basename(u))).sort())
  })

  it('every new text in every language of the site (CLAUDE.md §4), with its numbers from the code, never written in', () => {
    const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/src/strings-277.json'), 'utf8'))
    const codes = [...INTERFACE_LANGS, 'kk', 'kmr', 'ky', 'sq', 'tg', 'tk']
    for (const l of codes) {
      const t = T[l] as { feats: Record<string, string[]>; steps: Record<string, string[]>; app: Record<string, unknown> }
      for (const k of ['muezzins', 'meaning', 'qudsi', 'library', 'widgets', 'look']) expect(t.feats[k], `${l} feats.${k}`).toHaveLength(2)
      for (const k of ['muezzins', 'library', 'widgets', 'look', 'home', 'adhkar', 'calendar', 'end', 'ramadan']) expect(t.steps[k], `${l} steps.${k}`).toHaveLength(3)
      for (const k of ['listen_h', 'listen_p', 'listen_credit', 'view_open', 'view_close', 'view_prev']) expect(typeof (t as Record<string, unknown>)[k], `${l} ${k}`).toBe('string')
      for (const k of ['listen', 'opening', 'fajr', 'qudsi', 'look', 'builder']) expect(typeof t.app[k], `${l} app.${k}`).toBe('string')
      expect(Object.keys(t.app.d as object).sort(), l).toEqual([...STYLES].sort())
      // no number typed in the new texts: {books}, {muezzins}, {langs} only
      expect(JSON.stringify(S[l]).replace(/\{(books|muezzins|langs|designs)\}/g, '').replace(/"iznik2"/g, ''), l).not.toMatch(/[0-9٠-٩۰-۹০-৯]/)
    }
    // the adhan's words stay Arabic in every language, never translated
    for (const l of codes) expect(JSON.stringify(S[l].steps.muezzins), l).toContain('الصلاة خير من النوم')
  })

  it('«رمضان» in the tour (1.4.0): its words in every language, the alarm named as the app names it, the Arabic as decided', () => {
    type Steps = { steps: Record<string, string[]>; feats: Record<string, string[]>; web_ad_not: string }
    const AI = ['kk', 'kmr', 'ky', 'sq', 'tg', 'tk']
    for (const l of [...INTERFACE_LANGS, ...AI]) {
      const t = T[l] as unknown as Steps
      expect(t.steps.ramadan, l).toHaveLength(3)
      for (const x of t.steps.ramadan) expect(x.trim(), l).not.toBe('')
      expect(JSON.stringify([t.steps.ramadan, t.steps.widgets, t.web_ad_not]), l).not.toMatch(/[!！¡]/)
      if (AI.includes(l)) continue // the app has no such language: no name of its own to follow
      const pack = path.join(ROOT, `web/src/i18n/packs/${l}.json`)
      // the app's ten are in the table itself, the later ones in their packs (the table answers English until one is loaded)
      const name = fs.existsSync(pack) && !['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'].includes(l) ? (JSON.parse(fs.readFileSync(pack, 'utf8'))['web/src/native/suhoor-strings.ts#SUHOOR_TEXT'] as { name: string }).name : SUHOOR_TEXT[l].name
      expect(t.steps.ramadan[1], l).toContain(name)
    }
    const ar = T.ar as unknown as Steps
    expect(ar.steps.ramadan).toEqual([
      'رمضان في صفحة واحدة',
      'الوقت الباقي على الإفطار، وما يُقال عنده بمرجعه، ومواقيت الشهر كلها، وختمة تتوزع صفحاتها على ما بقي من الشهر. و«منبّه السحور» يرنّ قبل أذان الفجر بالوقت الذي تختاره، وهو مطفأ حتى تشغّله.',
      'تعرف من أول نظرة كم بقي على الإفطار.',
    ])
    expect(ar.steps.widgets[1]).toBe('على الآيفون: الصلاة القادمة، ومسار الشمس، والإفطار في أيام الصيام، والأذكار، والحديث القدسي، وآية اليوم، ومنها ما يظهر على شاشة القفل والساعة. وعلى أندرويد: الصلاة القادمة، ومواقيت اليوم، والتاريخ، وآية اليوم، وحديث اليوم، والمسبحة، والأذكار.')
    expect(ar.feats.widgets[1]).toBe('الصلاة القادمة، والأذكار، وآية اليوم')
    expect(ar.web_ad_not).toBe('ويبقى للتطبيق المحمّل وحده: الأذان بأصوات المؤذنين، وتذكير الأذكار والصيام، والودجت.')
  })

  it('«رمضان» is in the tour only where its picture is: never an empty phone, never another language’s picture', () => {
    const app = fs.readFileSync(path.join(PUBLIC, 'app.js'), 'utf8')
    // the list the page reads is the files on disk, and each has its height and top colour (tour-shots.mjs writes both)
    const onDisk = INTERFACE_LANGS.filter((l) => fs.existsSync(path.join(PUBLIC, 'img/s', `${l}-ramadan.webp`)))
    expect(facts.ramadan).toEqual([...onDisk])
    const meta = JSON.parse(app.match(/^var META = (.*);$/m)![1]) as Record<string, unknown>
    for (const l of onDisk) expect(meta[`${l}-ramadan`], l).toBeTruthy()
    // the page's own rule, run as it is written
    const steps = app.match(/^var STEPS = \[[\s\S]*?\n\];/m)![0]
    const rule = app.slice(app.indexOf('var ALL_STEPS = STEPS;'), app.indexOf('var VIEW = '))
    const here = (lang: string, have: string[], metas = have) =>
      new Function('TL', 'FACTS', 'META', 'RTL', `${steps}\n${rule}\nstepsHere(); return STEPS.map(function (s) { return s.id })`)(
        () => lang,
        { langs: [...INTERFACE_LANGS], ramadan: have },
        Object.fromEntries(metas.map((l) => [`${l}-ramadan`, { h: 878 }])),
        { ar: 1, ur: 1, fa: 1, ps: 1, ku: 1 },
      ) as string[]
    for (const l of INTERFACE_LANGS) {
      expect(here(l, []), l).not.toContain('ramadan')
      expect(here(l, ['ar', 'en'].filter((x) => x !== l)).includes('ramadan'), l).toBe(false)
      expect(here(l, [l]).indexOf('ramadan'), l).toBe(here(l, [l]).indexOf('home') + 1)
      expect(here(l, [l], []), l).not.toContain('ramadan')
    }
    expect(here('kk', ['en'])).toContain('ramadan') // a language the app has not: English screens, as its other steps
    expect(here('kk', ['ar'])).not.toContain('ramadan')
    expect(app).toMatch(/function renderStatic\(\) \{\n\s+stepsHere\(\);/)
  })

  it('each language’s page: its own address, preview and texts; the 32 in the sitemap', () => {
    for (const l of facts.langs) {
      const f = l === 'ar' ? 'index.html' : `${l}/index.html`
      const html = String(files[f])
      expect(html).toContain(`<link rel="canonical" href="${l === 'ar' ? SITE : `${SITE}${l}/`}">`)
      // Arabic and English: the one image of add-on 0072-add285 (live); each other language its own (ج11)
      if (l === 'ar' || l === 'en') expect(html).toContain(`<meta property="og:image" content="${SITE}assets/og-image.jpg">`)
      else expect(html).toContain(`<meta property="og:image" content="${SITE}img/og/${l}.jpg">`)
      expect(fs.existsSync(path.join(PUBLIC, `img/og/${l}.jpg`)), l).toBe(true)
      // the headline written in the page's language before any script
      const h1 = String((T[l] as { h1: string }).h1).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
      expect(html, l).toContain(`<h1 data-t="h1">${h1}</h1>`)
    }
    expect((String(files['sitemap.xml']).match(/<loc>/g) ?? []).length).toBe(32)
  })
})
