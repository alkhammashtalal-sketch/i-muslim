// The privacy and support site (reply 0033 §ج, as changed by add-on 0033-add1 §5): a separate Worker of static files
// named i-muslim-site, with nothing from another server, a strict CSP, and the support form's body as /api/report
// accepts it. Since add-on 0072-add209 the home page is the tour (index.html, tour.css, app.js, i18n/, img/), /get and
// /en/ are 302s in public/_redirects, and the Worker has no code. The form itself is driven in web/e2e-site/site.spec.ts.
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { NOTE_MAX, parseSourceReport } from '../src/report'
import { REPORT_MONTHS, RETENTION, USAGE_DAYS } from '../src/retention'
import { PRIVACY_PAGE_LANGS, SITE_ORIGIN, sitePage } from '../../web/src/v2/site/links'
import { INTERFACE_LANGS } from '../../shared/langs'
import { SITE_LINKS } from '../../web/src/v2/site/strings'
// @ts-expect-error a plain ES module without types
import { COPIES } from '../../site/scripts/copy-assets.mjs'
// @ts-expect-error a plain ES module without types
import { parseHeaders, parseRedirects, redirectOf, resolve } from '../../site/scripts/serve.mjs'
// @ts-expect-error a plain ES module without types
import { FILES as QR_FILES, QR_URL } from '../../scripts/qr/make-site-qr.mjs'
// @ts-expect-error a plain ES module without types
import { APP_STORE_URL as SITE_APP_STORE_URL, PLAY_STORE_URL as SITE_PLAY_STORE_URL, playButton } from '../../site/src/stores.js'
import { APP_STORE_URL } from '../../web/src/native/share-text'
import { JOURNEY_TEXT } from '../../web/src/native/journey-strings'
import { STRINGS } from '../../web/src/i18n'
import { ERASE_TEXT } from '../../web/src/storage/erase-strings'
import { SYNC_TEXT } from '../../web/src/storage/sync-strings'
import { TODAY } from '../../web/src/v2/daily/strings-today'

const ROOT = path.resolve(import.meta.dirname, '../..')
const SITE = path.join(ROOT, 'site')
const PUBLIC = path.join(SITE, 'public')
const read = (p: string) => fs.readFileSync(path.join(PUBLIC, p), 'utf8')
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
/** The privacy policy's pages (add-on 0072-add158 §3.4): Arabic (the reference) and English, reviewed, and the other
 *  eight of CLAUDE.md §4 as machine translation, each marked so at its top. */
const POLICY = LANGS.map((l) => ({ lang: l, file: l === 'ar' ? 'privacy.html' : `${l}/privacy.html`, url: l === 'ar' ? '/privacy' : `/${l}/privacy` }))
const MACHINE = POLICY.filter((p) => p.lang !== 'ar' && p.lang !== 'en')
const RTL = new Set(['ar', 'ur', 'fa', 'ps', 'ku'])
/** A page's language: its folder, or Arabic at the root. */
const pageLang = (file: string) => (file.includes('/') ? file.split('/')[0] : 'ar')
/** The app's name in a language, as the app itself writes it (web/src/i18n/<lang>.ts `appName`; English for the rest). */
const appName = (lang: string) => (lang === 'en' ? 'Muslim' : fs.readFileSync(path.join(ROOT, `web/src/i18n/${lang}.ts`), 'utf8').match(/appName: '([^']+)'/)![1])
/** The support and privacy address (reply 0038): an address, not the app's name in text, so it alone may hold «imuslim». */
const MAIL = 'imuslim.support@gmail.com'

/** JSONC → JSON: comments removed outside strings. */
function parseJsonc(text: string): Record<string, unknown> {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') {
      const end = text.indexOf('"', i + 1)
      let j = end
      while (text[j - 1] === '\\') j = text.indexOf('"', j + 1)
      out += text.slice(i, j + 1)
      i = j
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++
      out += '\n'
    } else if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i) + 1
    } else out += c
  }
  return JSON.parse(out)
}

const HTML = (() => {
  const walk = (d: string): string[] => fs.readdirSync(path.join(PUBLIC, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.html') ? [path.join(d, e.name)] : []))
  return walk('')
})()
/** The home page of add-on 0072-add209 (the tour), built apart from the other pages: its own checks below. Since
 *  add-on 0072-add277 (ج11) it is written in each of the 32 languages from site/src/home.html by
 *  site/scripts/site-build.mjs: Arabic at the root, the others at /<code>/ (worker/test/site-277.test.ts). */
const HOME = 'index.html'
const HOMES = HTML.filter((f) => /^(?:[a-z]{2,3}\/)?index\.html$/.test(f))
/** Every other page: privacy, support, 404, and the old download and languages pages left in place. */
const OLD_HTML = HTML.filter((f) => !HOMES.includes(f))
const PAGES = [
  { file: 'privacy.html', url: '/privacy', lang: 'ar' },
  { file: 'support.html', url: '/support', lang: 'ar' },
  { file: 'en/privacy.html', url: '/en/privacy', lang: 'en' },
  { file: 'en/support.html', url: '/en/support', lang: 'en' },
]
const REDIRECTS = parseRedirects(read('_redirects'))
/** Where a path of the site lands, as Cloudflare answers it: a _redirects rule first, then the static files. */
const land = (local: string) => {
  const u = new URL(local, SITE_ORIGIN)
  const moved = redirectOf(REDIRECTS, u) as { location: string } | null
  return resolve(moved ? new URL(moved.location, SITE_ORIGIN).pathname : u.pathname)
}
const attrs = (html: string, tag: string, attr: string) => [...html.matchAll(new RegExp(`<${tag}\\b[^>]*\\s${attr}="([^"]*)"`, 'g'))].map((m) => m[1])
/** The text a reader sees: no tags, attributes, comments, or the hidden store links' box. */
const visibleText = (html: string) =>
  html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<head>[\s\S]*?<\/head>/, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')

describe('site/wrangler.jsonc', () => {
  const raw = fs.readFileSync(path.join(SITE, 'wrangler.jsonc'), 'utf8')
  const cfg = parseJsonc(raw)

  it('is the Worker i-muslim-site: static files only, no Worker code (add-on 0072-add209 §3)', () => {
    expect(cfg.name).toBe('i-muslim-site')
    // Only these keys: no main, no D1, no Vectorize, no AI, no vars, no triggers, no routes, no env.
    expect(Object.keys(cfg).sort()).toEqual(['$schema', 'assets', 'compatibility_date', 'name'])
    const assets = cfg.assets as Record<string, unknown>
    // No binding and no run_worker_first: with no code, every path is the static files, and _redirects applies to /get.
    expect(Object.keys(assets).sort()).toEqual(['directory', 'html_handling', 'not_found_handling'])
    expect(path.resolve(SITE, assets.directory as string)).toBe(PUBLIC)
    expect(assets.html_handling).toBe('auto-trailing-slash')
    expect(assets.not_found_handling).toBe('404-page')
    // scripts/wr.sh reads the same file with grep: none of the words it refuses appears, even in a comment, and no main.
    expect(raw).not.toMatch(/"(d1_databases|vectorize|triggers|routes|kv_namespaces|r2_buckets|durable_objects|services|ai|queues|env|vars)"/)
    expect(raw).not.toMatch(/"main"|"binding"|"run_worker_first"/)
    // The old /get code stays in the repository, unused, and says so on its first line.
    for (const f of ['src/get.js', 'src/stores.js']) expect(fs.readFileSync(path.join(SITE, f), 'utf8').split('\n')[0], f).toMatch(/0072-add209.*_redirects/)
  })

  it('passes scripts/wr.sh only as itself (dry decision, wrangler never runs)', () => {
    const wr = (args: string[], cwd: string) => {
      const r = spawnSync('bash', [path.join(ROOT, 'scripts/wr.sh'), ...args], { cwd, env: { ...process.env, WR_DRY: '1' }, encoding: 'utf8' })
      return { code: r.status, out: `${r.stdout}${r.stderr}` }
    }
    expect(wr(['deploy', '-c', 'site/wrangler.jsonc'], ROOT)).toMatchObject({ code: 0, out: expect.stringContaining('ALLOW: deploy to i-muslim-site') })
    expect(wr(['deploy', '-c', '../site/wrangler.jsonc', '--dry-run'], path.join(ROOT, 'worker'))).toMatchObject({ code: 0 })
    expect(wr(['deploy', '-c', 'site/wrangler.jsonc', '--name', 'i-muslim'], ROOT).code).toBe(2)
    expect(wr(['triggers', 'deploy', '-c', 'site/wrangler.jsonc'], ROOT).code).toBe(2)
    expect(wr(['delete', '-c', 'site/wrangler.jsonc'], ROOT).code).toBe(2)
  })
})

describe('the pages', () => {
  it('are the home page, privacy and support in two languages, the two not-found pages, and the old pages left in place', () => {
    // The old download and languages pages (add-ons 0072-add81, 0072-add181 §6) are not named for removal by add209 §3;
    // the home page in each of the 32 languages (add-on 0072-add277 ج11): /en/ is English's again; /app (add-on
    // 0072-add285) goes to the App Store.
    expect(HOMES).toHaveLength(INTERFACE_LANGS.length)
    expect(HTML.sort()).toEqual(['404.html', 'app.html', 'en/404.html', 'en/get.html', 'en/languages.html', 'en/privacy.html', 'en/support.html', 'get.html', 'languages.html', 'privacy.html', 'support.html', ...MACHINE.map((p) => p.file), ...HOMES].sort())
    expect(resolve('/')).toEqual({ file: path.join(PUBLIC, 'index.html') })
    for (const p of PAGES) expect(resolve(p.url), p.url).toEqual({ file: path.join(PUBLIC, p.file) })
    expect(resolve('/privacy.html')).toEqual({ redirect: '/privacy' })
    expect(resolve('/_headers')).toEqual({ notFound: true })
    expect(resolve('/_redirects')).toEqual({ notFound: true })
    // /get and /app are their own pages, which assets/route.js sends a phone on from (20 Dec); /en/ is the English home, /en goes there.
    expect(land('/get')).toEqual({ file: path.join(PUBLIC, 'get.html') })
    expect(land('/app')).toEqual({ file: path.join(PUBLIC, 'app.html') })
    expect(land('/en/')).toEqual({ file: path.join(PUBLIC, 'en/index.html') })
    expect(land('/en')).toEqual({ redirect: '/en/' })
  })

  it.each(OLD_HTML)('%s: language, title, and nothing from another server or inline', (file) => {
    const html = read(file)
    const lang = pageLang(file)
    expect(html).toMatch(new RegExp(`^<!doctype html>\\n<html lang="${lang}" dir="${RTL.has(lang) ? 'rtl' : 'ltr'}">`))
    expect(html).toMatch(/<meta charset="utf-8">/)
    expect(html).toMatch(/<meta name="viewport" content="width=device-width, initial-scale=1/)
    // The name «مسلم», Muslim, or the app's own name in the page's language (CLAUDE.md §8).
    expect(html).toMatch(new RegExp(`<title>[^<]*${appName(lang)}</title>`))
    // Scripts: files of this site only, never inline; no inline styles or handlers (the CSP would block them anyway).
    for (const tag of html.match(/<script\b[^>]*>/g) ?? []) expect(tag).toMatch(/^<script src="\/assets\/[a-z-]+\.js" defer>$/)
    expect(html).not.toMatch(/<script\b(?![^>]*\ssrc=)[^>]*>/)
    expect(html).not.toMatch(/<style\b|\sstyle="|\son[a-z]+="/i)
    // Stylesheets, fonts, images: from this site.
    for (const u of [...attrs(html, 'link', 'href').filter((h) => !/hreflang/.test(h)), ...attrs(html, 'img', 'src'), ...attrs(html, 'script', 'src')]) {
      if (u.startsWith(SITE_ORIGIN)) continue
      expect(u, `${file}: ${u}`).toMatch(/^\/[^/]/)
    }
    expect(html).not.toMatch(/<link\b[^>]*rel="(stylesheet|preload|preconnect|dns-prefetch)"[^>]*href="https?:/)
    expect(html).not.toMatch(/fonts\.googleapis|fonts\.gstatic|cdn\./)
    // The name is «مسلم» / Muslim; the internal identifier i-muslim never shows as text (CLAUDE.md §8). The support
    // address is the one exception, exactly as written.
    expect(visibleText(html).replaceAll(MAIL, ' ')).not.toMatch(/i-?muslim/i)
  })

  it('every link and file reference inside the site resolves; links out open without a referrer', () => {
    for (const file of OLD_HTML) {
      const html = read(file)
      const refs = [...attrs(html, 'a', 'href'), ...attrs(html, 'link', 'href'), ...attrs(html, 'img', 'src'), ...attrs(html, 'script', 'src')]
      for (const ref of refs) {
        const local = ref.startsWith(SITE_ORIGIN) ? ref.slice(SITE_ORIGIN.length) || '/' : ref.startsWith('/') ? ref : null
        if (local) {
          // A query does not change the file (the static server's resolve, site/scripts/serve.mjs).
          const r = land(local.split('?')[0])
          expect(r.file, `${file}: ${ref}`).toBeTruthy()
        } else if (ref.startsWith('mailto:')) {
          expect(ref, file).toBe(`mailto:${MAIL}`) // the one address, nothing appended (no subject or body)
        } else {
          expect(ref, `${file}: ${ref}`).toMatch(/^https:\/\//)
          const tag = html.match(new RegExp(`<a\\b[^>]*href="${ref.replace(/[.?*+^$()[\]{}|\\/]/g, '\\$&')}"[^>]*>`))![0]
          expect(tag, `${file}: ${ref}`).toMatch(/rel="noopener noreferrer"/)
        }
      }
    }
  })

  it('each page links its counterpart in the other language, and the three pages to each other', () => {
    for (const p of PAGES) {
      const html = read(p.file)
      const other = p.lang === 'ar' ? `/en${p.url === '/' ? '/' : p.url}` : p.url.replace(/^\/en/, '') || '/'
      expect(html, p.file).toContain(`<a class="lang" href="${other}"`)
      const base = p.lang === 'ar' ? '' : '/en'
      for (const target of [`${base}/`, `${base}/privacy`, `${base}/support`]) expect(html, `${p.file} → ${target}`).toContain(`href="${target}"`)
      expect(html.match(/aria-current="page"/g), p.file).toHaveLength(1)
    }
  })

  it('the store buttons: App Store first with its link, then the Play Store from site/src/stores.js (add-on 0072-add81 §2.2)', () => {
    expect(SITE_APP_STORE_URL).toBe(APP_STORE_URL)
    // The home page: the App Store, then the Play Store next to it (a link, no «قيد الاختبار» mark since 20 Dec), then the web.
    const home = read(HOME)
    const a = home.indexOf(`<a class="store" href="${APP_STORE_URL}"`)
    const w = home.indexOf('<a class="store web" data-web ')
    const p = home.indexOf(`<a class="store" href="${SITE_PLAY_STORE_URL}"`)
    expect(home).not.toMatch(/store off|playPill|playrow|playRow/)
    expect(a).toBeGreaterThan(0)
    expect(p).toBeGreaterThan(a)
    expect(w).toBeGreaterThan(p)
    expect(SITE_PLAY_STORE_URL).toBe('https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim')
    // The old download pages, left in place.
    for (const file of ['get.html', 'en/get.html']) {
      const html = read(file)
      const lang = file.startsWith('en/') ? 'en' : 'ar'
      expect(html).toMatch(/<div class="stores">/)
      const tags = html.match(/<(a|span)\b[^>]*data-store="[^"]+"[^>]*>/g) ?? []
      expect(tags.map((t) => t.match(/data-store="([^"]+)"/)![1]), file).toEqual(['app-store', 'google-play'])
      expect(tags[0]).toBe(`<a class="btn btn-primary" data-store="app-store" href="${APP_STORE_URL}" rel="noopener noreferrer">`)
      // The Play Store (add-on 0072-add179 §3): a link, the site's own pill, with no «قيد الاختبار» mark.
      expect(html, file).toContain(playButton(lang))
      expect(tags[1]).toMatch(/href="https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.alkhammashtalal\.imuslim"/)
      expect(visibleText(html)).not.toMatch(/قيد الاختبار|in testing/i)
      expect(html).toContain('<script src="/assets/route.js" defer></script>')
      // No hidden store button is left on any page.
      expect(html).not.toMatch(/data-store="[^"]+"[^>]*\shidden\b/)
    }
    for (const f of ['privacy.html', 'support.html', 'en/privacy.html', 'en/support.html']) expect(read(f), f).not.toMatch(/data-store=/)
  })

  it('«افتح على الويب» opens the web version on next, the app’s server (docs/ENVIRONMENTS.md), never the live link', () => {
    const next = 'https://i-muslim-next.alkhammashtalal.workers.dev/'
    // The home page (add209): «افتحه على الويب».
    expect(read(HOME)).toContain('افتحه على الويب')
    expect(read(HOME)).toContain(`<a class="store web" data-web href="${next}" rel="noopener noreferrer">`)
    expect(read('get.html')).toContain(`<a class="btn" data-web href="${next}" rel="noopener noreferrer">افتح على الويب</a>`)
    expect(read('en/get.html')).toContain(`<a class="btn" data-web href="${next}?lang=en" rel="noopener noreferrer">Open on the web</a>`)
    for (const f of [...HTML, 'app.js']) expect(read(f), f).not.toMatch(/https:\/\/i-muslim\.alkhammashtalal/)
  })

  it('the QR code of the stable link /get (add-on 0072-add81 §2.3) is the master in design/qr byte for byte', () => {
    expect(QR_URL).toBe(`${SITE_ORIGIN}/get`)
    expect(QR_FILES.site).toBe('site/public/assets/qr-get.svg')
    expect(read('assets/qr-get.svg')).toBe(fs.readFileSync(path.join(ROOT, QR_FILES.svg), 'utf8'))
    // The home page of add209 carries its own QR codes in img/: the App Store's and the web's.
    for (const q of ['img/qr-appstore.svg', 'img/qr-web.svg']) expect(read(HOME), q).toContain(`<img class="qr" src="/${q}"`)
    // The old App Store code is gone from the site.
    expect(fs.existsSync(path.join(PUBLIC, 'assets/qr-app-store.svg'))).toBe(false)
    for (const f of HTML) expect(read(f), f).not.toContain('qr-app-store')
  })

  it('the live cards of add-on 0072-add89 are gone (no page had them since add209): no file of theirs is sent, and the approved painting is the app’s alone', () => {
    for (const f of ['assets/live.js', 'assets/live.css', 'art']) expect(fs.existsSync(path.join(PUBLIC, f)), f).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'site/live'))).toBe(false)
    for (const f of [...HTML, 'app.js', 'tour.css', 'assets/site.css']) expect(read(f), f).not.toMatch(/assets\/live\.|["'(]\/art\//)
  })

  it('the first load of the home page stays under 1.5 MB on the wire (add-on 0072-add89 §4)', () => {
    // what a phone loads before it scrolls: the page, its style sheet, its scripts and texts (sent compressed), the pictures that do
    // not wait for the scroll, and the fonts of the style sheet that hold Arabic. 1.5 MB = 1,500,000 bytes here
    const html = read(HOME)
    const css = read('tour.css')
    const eager = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((t) => !/loading="lazy"/.test(t)).map((t) => t.match(/\bsrc="\/([^"?]+)/)?.[1])
    const files = new Set([HOME, 'tour.css', 'facts.js', 'app.js', 'i18n/ar.json', ...eager.filter((f): f is string => !!f), ...[...css.matchAll(/url\((fonts\/[^)]*arabic-(?:arabic-)?\d+[^)]*)\)/g)].map((m) => m[1])])
    const sizes = [...files].map((f) => [f, /\.(html|css|js|json|svg)$/.test(f) ? zlib.gzipSync(fs.readFileSync(path.join(PUBLIC, f)), { level: 6 }).length : fs.statSync(path.join(PUBLIC, f)).size] as const)
    expect([...files].filter((f) => f.startsWith('fonts/')).length).toBeGreaterThan(2)
    // and what the style sheet and the tour draw with them: its textures, and the first three steps' screens and their bar (app.js
    // preload), in the language whose screens weigh most
    const textures = [...css.matchAll(/url\((img\/[^)]+)\)/g)].map((m) => m[1])
    expect(textures.length).toBeGreaterThan(2)
    expect(read('app.js')).toContain('for (var k = from; k < Math.min(STEPS.length, from + 3); k++) shotsOf(STEPS[k]).forEach(warm);')
    const steps = [...read('app.js').matchAll(/\{id:'[^']+', ch:'[^']+',[^}]*?scr:'([^']+)'/g)].map((m) => m[1]).filter((x) => x !== 'ramadan' || !read('facts.js').includes('"ramadan":[]')).slice(0, 3)
    expect(steps).toEqual(['welcome', 'home', 'ask'])
    const bytes = (f: string) => (fs.existsSync(path.join(PUBLIC, f)) ? fs.statSync(path.join(PUBLIC, f)).size : 0)
    const langs = [...new Set(fs.readdirSync(path.join(PUBLIC, 'img/s')).map((f) => f.split('-')[0]))]
    const heaviest = Math.max(...langs.map((l) => [...steps, 'nav'].reduce((n, x) => n + bytes(`img/s/${l}-${x}.webp`), 0)))
    const total = sizes.reduce((n, [, b]) => n + b, 0) + textures.reduce((n, f) => n + bytes(f), 0) + heaviest
    expect(heaviest).toBeGreaterThan(500_000)
    expect(total, JSON.stringify({ sizes, heaviest })).toBeLessThan(1_500_000)
  })

  it('light only: no dark mode, ever, as in the app (add-on 0072-add64 §1)', () => {
    const css = read('assets/site.css')
    expect(css).not.toMatch(/prefers-color-scheme/)
    expect(css).toMatch(/color-scheme: light;/)
    for (const f of OLD_HTML) expect(read(f), f).toContain('<meta name="color-scheme" content="light">')
    for (const f of [...HTML, 'tour.css', 'app.js']) expect(read(f), f).not.toMatch(/prefers-color-scheme|content="light dark"/)
  })

  it('the old screens in assets/shots (add-ons 0072-add89 §3, 0072-add93), kept unchanged with assets/: WebP, light', () => {
    for (const x of fs.readdirSync(path.join(PUBLIC, 'assets/shots'))) {
      const file = fs.readFileSync(path.join(PUBLIC, 'assets/shots', x))
      expect(file.subarray(0, 4).toString(), x).toBe('RIFF')
      expect(file.subarray(8, 12).toString(), x).toBe('WEBP')
      expect(file.length, x).toBeLessThan(160_000)
    }
    // The screenshots stay light: under 1 MB in all.
    const total = fs.readdirSync(path.join(PUBLIC, 'assets/shots')).reduce((n, x) => n + fs.statSync(path.join(PUBLIC, 'assets/shots', x)).size, 0)
    expect(total).toBeLessThan(1_000_000)
  })

  it('the stylesheet loads only files of this site, and they exist', () => {
    const css = read('assets/site.css')
    expect(css).not.toMatch(/@import|https?:/)
    for (const [, u] of css.matchAll(/url\('([^']+)'\)/g)) expect(fs.existsSync(path.join(PUBLIC, u)), u).toBe(true)
  })

  it('the fonts and the icon are the app’s own files, unchanged, with their licences', () => {
    for (const [from, to] of COPIES as [string, string][]) {
      const src = path.join(ROOT, from)
      expect(fs.existsSync(path.join(PUBLIC, to)), to).toBe(true)
      if (fs.existsSync(src)) expect(fs.readFileSync(path.join(PUBLIC, to)).equals(fs.readFileSync(src)), to).toBe(true)
    }
    expect(read('fonts/LICENSE-ibm-plex-sans-arabic.txt')).toMatch(/SIL Open Font License, Version 1\.1/)
  })

  it('the mark is the app icon alone, and the name is set in IBM Plex Sans Arabic (reply 0037 §4.3); Amiri only for the home page of add209', () => {
    const css = read('assets/site.css')
    expect(css).not.toMatch(/amiri/i)
    // Amiri for the home page of add209 (tour.css): the Arabic Bold and Regular the app self-hosts, and the Latin files of
    // @fontsource/amiri 5.3.0, with the one OFL licence beside them.
    expect(fs.readdirSync(path.join(PUBLIC, 'fonts')).filter((f) => /amiri/i.test(f)).sort()).toEqual(['LICENSE-amiri.txt', 'amiri-arabic-400-normal.woff2', 'amiri-arabic-700-normal.woff2', 'amiri-latin-400-italic.woff2', 'amiri-latin-400-normal.woff2', 'amiri-latin-700-normal.woff2'])
    expect(read('fonts/LICENSE-amiri.txt')).toMatch(/SIL Open Font License, Version 1\.1/)
    const rule = (sel: string) => css.match(new RegExp(`(?:^|\\n)${sel.replace(/\./g, '\\.')} \\{([^}]*)\\}`))![1]
    for (const sel of ['.wordmark', '.hero .name']) {
      expect(rule(sel), sel).toMatch(/font-family: var\(--font-ui\);/)
      expect(rule(sel), sel).toMatch(/font-weight: 700;/)
    }
    expect(css).toMatch(/--font-ui: 'IBM Plex Sans Arabic',/)
    // The 700 weight the name uses is one of the fonts the site carries.
    expect(css).toMatch(/font-weight: 700;\n {2}font-display: swap;\n {2}src: url\('\/fonts\/ibm-plex-sans-arabic-arabic-700-normal\.woff2'\)/)
    // Every header: the icon, then the name; the home page: the icon, then the name as its title.
    for (const f of OLD_HTML)
      expect(read(f), f).toMatch(/<a class="brand" href="\/(en\/)?"><img src="\/assets\/icon-192\.png" width="36" height="36" alt=""><span class="wordmark"( lang="ar" aria-hidden="true")?>مسلم<\/span>/)
  })
})

describe('the home page of add-on 0072-add209 (index.html, tour.css, app.js, i18n/, img/)', () => {
  const html = read(HOME)
  const css = read('tour.css')
  const js = read('app.js')
  const NEXT = 'https://i-muslim-next.alkhammashtalal.workers.dev/'

  it('is the Arabic page with «افتحه على الويب», its files beside it', () => {
    expect(html).toMatch(/^<!DOCTYPE html>\n<html lang="ar" dir="rtl">/i)
    expect(html).toMatch(/<title>مسلم[^<]*<\/title>/)
    expect(html).toContain('افتحه على الويب')
    for (const f of ['tour.css', 'app.js', 'facts.js', 'i18n/fr.json', 'i18n/ai/kk.json', 'img/og/ar.jpg', 'img/qr-web.svg', 'img/qr-appstore.svg'])
      expect(fs.existsSync(path.join(PUBLIC, f)), f).toBe(true)
    // The link preview (og:image), 1200×630, a JPEG of this site (add-on 0072-add285: assets/og-image.jpg).
    expect(html).toContain(`<meta property="og:image" content="${SITE_ORIGIN}/assets/og-image.jpg">`)
    expect(fs.readFileSync(path.join(PUBLIC, 'assets/og-image.jpg')).subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))).toBe(true)
    // Every language file is JSON; the source files of the build are not published.
    for (const d of ['i18n', 'i18n/ai']) for (const f of fs.readdirSync(path.join(PUBLIC, d)).filter((x) => x.endsWith('.json'))) expect(() => JSON.parse(read(`${d}/${f}`)), `${d}/${f}`).not.toThrow()
    for (const f of ['app.src.js', 'build.py', 'boxes.json', 'og-src.html', 'check.py']) expect(fs.existsSync(path.join(PUBLIC, f)), f).toBe(false)
  })

  it('no inline code or style: one script file, one stylesheet, no style attribute or handler (the CSP would block them)', () => {
    // Two script files (the app's facts, then the page), and one data block the browser never runs: the structured
    // data (application/ld+json, add-on 0072-add277 ج12), JSON with no «<» in it.
    expect(html.match(/<script\b[^>]*>/g)).toEqual(['<script type="application/ld+json">', '<script src="/facts.js">', '<script src="/app.js">'])
    expect(html).not.toMatch(/<script\b(?![^>]*\ssrc=)(?![^>]*type="application\/ld\+json")[^>]*>/)
    expect(() => JSON.parse(html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)![1])).not.toThrow()
    expect(html).not.toMatch(/<style\b|\sstyle=|\son[a-z]+=|javascript:/i)
    expect([...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)].map((m) => m[0])).toEqual(['<link rel="stylesheet" href="/tour.css">'])
    // The script writes no style attribute or element, and runs no string as code.
    expect(js).not.toMatch(/\sstyle=|<style\b|setAttribute\(\s*['"]style|cssText|\beval\(|new Function|javascript:|\son[a-z]+=["']/i)
    expect(css).not.toMatch(/expression\(|javascript:/i)
  })

  it('nothing from another server: every file it loads is a path of this site, and it exists', () => {
    // Stylesheets, icons, scripts and images in the page: relative paths or this site's own origin.
    const loads = [
      ...[...html.matchAll(/<link\b[^>]*>/g)].map((m) => m[0]).filter((t) => !/rel="(canonical|alternate)"/.test(t)).map((t) => t.match(/href="([^"]+)"/)![1]),
      ...attrs(html, 'script', 'src'),
      ...attrs(html, 'img', 'src'),
    ]
    expect(loads.length).toBeGreaterThan(5)
    for (const u of loads) {
      expect(u, u).not.toMatch(/^(https?:)?\/\//)
      expect(fs.existsSync(path.join(PUBLIC, u.replace(/^\//, '').replace(/\?.*$/, ''))), u).toBe(true)
    }
    // The stylesheet: no @import, every url() a file here (the Amiri Latin and Plex files in fonts/, the art in img/).
    expect(css).not.toMatch(/@import|https?:|\/\//)
    const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1].replace(/['"]/g, ''))
    expect(urls.length).toBeGreaterThan(5)
    for (const u of urls) expect(fs.existsSync(path.join(PUBLIC, u)), u).toBe(true)
    // The script reads only its own language files (connect-src 'self'), by relative path.
    // and the film's own files (25 Dec 2026: the scene, and the film by either way), every one a path of this site.
    expect([...js.matchAll(/\bfetch\(([^)]{0,22})/g)].map((m) => m[1])).toEqual(['url', "'/film/scene' + (inner", 'FILM.lo.u', 'q.u'])
    for (const u of js.matchAll(/'\/film\/[^']*'/g)) expect(u[0]).toMatch(/^'\/film\/(scene)?'$/)
    // From the site's root, so a language's own page (/fr/) reads the same files (add-on 0072-add277 ج11).
    expect(js).toContain("var AI_URL = window.MUSLIM_I18N_AI || '/i18n/ai/';")
    expect(js).toContain("var url = isFull(code) ? '/i18n/' + code + '.json' : AI_URL + code + '.json';")
    // No font, script or style service anywhere in the new files.
    for (const [f, t] of [[HOME, html], ['tour.css', css], ['app.js', js]] as const) expect(t, f).not.toMatch(/fonts\.googleapis|fonts\.gstatic|cdn\.|cdnjs|jsdelivr|unpkg|googletagmanager|google-analytics/)
    // The only other addresses are links a visitor follows (never loaded): this site, the web app on next, the App
    // Store, and WhatsApp's share link; and the structured data's vocabulary, a name, never fetched.
    const hosts = new Set([...`${html}\n${js}`.matchAll(/https?:\/\/[^/"'\s)<>\\]+/g)].map((m) => m[0]))
    expect([...hosts].sort()).toEqual([SITE_ORIGIN, NEXT.slice(0, -1), 'https://apps.apple.com', 'https://play.google.com', 'https://wa.me', 'https://schema.org'].sort())
  })

  it('no dark mode, the name «مسلم», and the internal identifier never shown as text (CLAUDE.md §8)', () => {
    expect(css).not.toMatch(/prefers-color-scheme/)
    expect(html).toMatch(/<a class="mark" href="#hero" aria-label="مسلم">مسلم<\/a>/)
    expect(visibleText(html)).not.toMatch(/i-?muslim/i)
  })
})

describe('public/_redirects (add-on 0072-add209 §3; add-on 0072-add277 ج11)', () => {
  it('no rule at all since 20 Dec: /get and /app are pages (assets/route.js sends a phone to its store); /en/ is the English home', () => {
    expect(read('_redirects').split('\n').filter((l) => l.trim() && !l.startsWith('#'))).toEqual([])
    const at = (p: string) => redirectOf(REDIRECTS, new URL(p, SITE_ORIGIN))
    expect(at('/get')).toBeNull()
    expect(at('/app')).toBeNull()
    expect(at('/en/')).toBeNull()
    expect(at('/en')).toBeNull()
    // Nothing else moves: the English privacy and support pages stay where the App Store listing points.
    for (const p of ['/', '/privacy', '/support', '/en/privacy', '/en/support', '/en/get', '/i18n/fr.json']) expect(at(p), p).toBeNull()
  })
})

describe('public/_headers', () => {
  const rules = parseHeaders(read('_headers')) as [RegExp, [string, string][]][]
  const all = Object.fromEntries(rules.filter(([re]) => re.test('/privacy')).flatMap(([, hs]) => hs).map(([k, v]) => [k.toLowerCase(), v]))
  const csp = Object.fromEntries(all['content-security-policy'].split(';').map((d: string) => d.trim().split(/\s+/)).map(([k, ...v]: string[]) => [k, v]))

  it('a strict CSP: this site only, no inline code; connections to this site (i18n/*.json) and the app server', () => {
    expect(csp['default-src']).toEqual(["'none'"])
    expect(csp['script-src']).toEqual(["'self'"])
    expect(csp['style-src']).toEqual(["'self'"])
    expect(csp['font-src']).toEqual(["'self'"])
    expect(csp['img-src']).toEqual(["'self'"])
    // «استمع»: the muezzins' clips, this site's copies of the app's files (add-on 0072-add277 §1.4)
    // blob: the film's buffer in the browser (25 Dec 2026): this host answers no byte ranges (worker/test/site-film.test.ts)
    expect(csp['media-src']).toEqual(["'self'", 'blob:'])
    expect(csp['frame-ancestors']).toEqual(["'none'"])
    expect(csp['form-action']).toEqual(["'none'"])
    expect(csp['base-uri']).toEqual(["'none'"])
    expect(all['content-security-policy']).not.toMatch(/unsafe-|\*/)
    // The home page reads its own i18n/*.json (add-on 0072-add209 §3), and the form posts where the CSP allows, in both
    // languages; nothing else.
    expect(csp['connect-src']).toEqual(["'self'", 'https://i-muslim-next.alkhammashtalal.workers.dev'])
    expect(all['content-security-policy']).toContain("connect-src 'self' https://i-muslim-next.alkhammashtalal.workers.dev;")
    for (const f of ['support.html', 'en/support.html']) expect(csp['connect-src']).toContain(read(f).match(/data-api="([^"]+)"/)![1])
    expect(all['referrer-policy']).toBe('no-referrer')
    expect(all['x-content-type-options']).toBe('nosniff')
    expect(all['permissions-policy']).toMatch(/camera=\(\), microphone=\(\), geolocation=\(\)/)
  })
})

describe('the privacy policy', () => {
  const ar = visibleText(read('privacy.html'))
  const en = visibleText(read('en/privacy.html'))

  it('carries its date of last update', () => {
    // when each permission is asked for, said as it is since the first opening asks (28 December), the same day in all ten pages.
    for (const p of POLICY) expect(read(p.file), p.file).toMatch(/<time datetime="2026-12-28">/)
    expect(ar).toContain('آخر تحديث: ٢٨ ديسمبر ٢٠٢٦')
    expect(en).toContain('Last updated: 28 December 2026')
  })

  it('says when each permission is asked for: at the first opening too, by the button the app has there, in every language (review of 28 December)', () => {
    // the app: the first opening's one press asks for the place, then the notifications, then the alarms (web/src/native/first-run-defaults.ts)
    expect(fs.readFileSync(path.join(ROOT, 'web/src/native/first-run-defaults.ts'), 'utf8')).toContain('export const DEFAULTS_LIVE = true')
    for (const p of POLICY) {
      const html = read(p.file)
      const t = JOURNEY_TEXT[p.lang]
      // a button's name as the page writes one: in its own quotation marks (the words themselves are everyday words in some languages)
      const named = (s: string, name: string) => s.split(new RegExp(`«\\s?${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s?»`)).length - 1
      const perms = html.slice(html.indexOf('id="p-perm"'), html.indexOf('id="p-delete"'))
      const device = html.slice(html.indexOf('id="p-device"'), html.indexOf('id="p-server"'))
      // the place, the notifications and the alarms among the permissions; the place and the notifications among what stays on the device
      expect(named(perms, t.start), `${p.file}: ${t.start}`).toBeGreaterThanOrEqual(3)
      expect(named(device, t.start), `${p.file}: ${t.start}`).toBeGreaterThanOrEqual(2)
      expect(named(perms, t.later), `${p.file}: ${t.later}`).toBeGreaterThanOrEqual(1)
      expect(named(device, t.later), `${p.file}: ${t.later}`).toBeGreaterThanOrEqual(1)
      expect(named(perms, t.cardAllow), `${p.file}: ${t.cardAllow}`).toBe(1)
      // «استعمل موقعي» by the name it has in the app, wherever the page names it: the place, the permission, the browser
      for (const s of [device, perms, html.slice(html.indexOf('id="p-web"'), html.indexOf('id="p-change"'))]) expect(named(s, TODAY[p.lang].useMyLocation), `${p.file}: ${TODAY[p.lang].useMyLocation}`).toBeGreaterThanOrEqual(1)
      // the place, the microphone, the notifications, the alarms, adding to Photos
      expect((perms.match(/<li>/g) ?? []).length, p.file).toBe(5)
      // and the copy in the person's own iCloud, with its switch (web/src/storage/cloud.ts)
      expect(named(device, SYNC_TEXT[p.lang].label), `${p.file}: ${SYNC_TEXT[p.lang].label}`).toBe(1)
      // what is in it that a reader may not expect (the steps of the starter path), and what the switch leaves there; read without the parts held back
      const seen = device.replace(/<!--[\s\S]*?-->/g, '')
      expect(named(seen, STRINGS[p.lang].starterTitle), `${p.file}: ${STRINGS[p.lang].starterTitle}`).toBe(1)
      expect(named(seen, ERASE_TEXT[p.lang].button), `${p.file}: ${ERASE_TEXT[p.lang].button}`).toBeGreaterThanOrEqual(1)
      expect(visibleText(html), p.file).toMatch(/1[.,]4[.,]0|١٫٤٫٠|۱٫۴٫۰|۱\.۴\.۰|১\.৪\.০/)
    }
    // the repository's document, both halves
    const doc = fs.readFileSync(path.join(ROOT, 'docs/PRIVACY.md'), 'utf8')
    expect(doc).not.toMatch(/asked only when you press|only when you press «use my location»|«استعمل موقعي» فقط، بنص الإذن|جرسًا أو مفتاح التذكير فقط/)
    for (const w of ['موافق، ابدأ', 'OK, start']) expect(doc).toContain(w)
    // the app saves videos to Photos too (SAVE_VIDEO); some of the settings are copied, not all; and the phone's own backup takes what the copy leaves
    expect(fs.readFileSync(path.join(ROOT, 'web/src/v2/cards/CardsSheet.tsx'), 'utf8')).toContain('export const SAVE_VIDEO = true')
    for (const w of ['صورة أو فيديو', 'تُنسخ بعض إعداداتك', 'النسخة الاحتياطية التي يصنعها نظام جوالك']) expect(ar).toContain(w)
    for (const w of ['حين تضغط «استعمل موقعي» فقط', 'ولا يطلبه إلا بضغطك', 'كل إذن يُطلب حين تحتاجه']) expect(ar).not.toContain(w)
    // (of the browser it is true, and its own section says so)
    const enApp = read('en/privacy.html').split('id="p-web"')[0]!
    for (const w of ['only when you press «Use my location»', 'Each permission is asked for when it is needed']) expect(enApp).not.toContain(w)
  })

  it('names what the app asks our server for by itself, in every language: the announced date (closed too), the latest version, the texts', () => {
    // web/src/v2/daily/store.ts and the phones' own reading of it, web/src/native/update-check.ts, web/src/native/offline.ts
    const HIJRI: Record<string, RegExp> = { ar: /التاريخ الهجري المعلن \(/, en: /announced Hijri date \(/, ur: /ہجری تاریخ \(/, id: /Hijriah yang diumumkan \(/, ms: /Hijrah yang diumumkan \(/, tr: /hicri tarih \(/, fr: /date hégirienne annoncée \(/, es: /hégira anunciada \(/, bn: /হিজরি তারিখ \(/, hi: /हिजरी तारीख़ \(/ }
    for (const p of POLICY) {
      const line = read(p.file).split('id="p-server"')[1].match(/<p>([^<]+)<\/p>/)![1]
      expect(line, p.file).toMatch(HIJRI[p.lang])
      // three things after the first colon, then the rest, which the person asks for
      expect(line.split(/ ?: ?/).length, p.file).toBe(3)
    }
    expect(ar).not.toContain('ولا يصل إليه شيء إلا حين تطلب')
    expect(en).not.toContain('nothing reaches it unless')
  })

  it('names, in both languages, what part ب of reply 0033 asks for', () => {
    const topics: [string, string][] = [
      ['لا حسابات', 'No accounts'],
      ['لا إعلانات', 'No ads'],
      ['أدوات تحليل أو تتبع', 'analytics or tracking'],
      ['تنبيهات محلية', 'local notifications'],
      ['«استعمل موقعي»', '«Use my location»'],
      ['٠٫٠١°', '0.01°'],
      ['سؤالك', 'Your question'],
      ['السؤال بالصوت', 'Asking by voice'],
      ['فالصوت لا يُخزَّن', 'the audio is never stored'],
      ['«أبلغ عن خطأ»', '«Report a mistake»'],
      ['«تواصل معنا»', '«Contact us»'],
      ['طلب لغة غير موجودة', 'Asking for a language'],
      ['«تأكد من فهمك»', '«Check your understanding»'],
      ['لا تُرسل ولا تُحفظ', 'never sent, kept or scored'],
      ['عنوان جهازك', 'internet address'],
    ]
    for (const [a, e] of topics) {
      expect(ar, a).toContain(a)
      expect(en, e).toContain(e)
    }
  })
})

describe('the privacy policy in the ten interface languages (add-on 0072-add158 §3.4)', () => {
  const SECTIONS = ['p-short', 'p-device', 'p-server', 'p-limit', 'p-others', 'p-perm', 'p-delete', 'p-web', 'p-change']
  const count = (html: string, re: RegExp) => (html.match(re) ?? []).length
  const en = read('en/privacy.html')

  it('one page per language at /<lang>/privacy (Arabic at /privacy), with the English page’s sections, items and facts', () => {
    for (const p of POLICY) {
      const html = read(p.file)
      expect(resolve(p.url), p.url).toEqual({ file: path.join(PUBLIC, p.file) })
      expect([...html.matchAll(/ id="(p-[a-z]+)"/g)].map((m) => m[1]), p.file).toEqual(SECTIONS)
      // A translation that dropped or merged an item would change these counts.
      for (const re of [/<li>/g, /<dt>/g, /<section /g, /href="mailto:/g]) expect(count(html, re), `${p.file} ${re}`).toBe(count(en, re))
      // Every page names the others for search engines, and marks its own place in the footer.
      for (const q of POLICY) expect(html, `${p.file} → ${q.lang}`).toContain(`<link rel="alternate" hreflang="${q.lang}" href="${SITE_ORIGIN}${q.url}">`)
      expect(html, p.file).toContain(`href="${p.url}" aria-current="page"`)
    }
  })

  it('the eight machine translations say so at the top and point to the Arabic page as the reference, and to the English', () => {
    for (const p of MACHINE) {
      const html = read(p.file)
      const top = html.slice(html.indexOf('<h1>'), html.indexOf('<p class="lead">'))
      expect(top, p.file).toMatch(new RegExp(`<p class="updated" lang="${p.lang}"><strong>[^<]+</strong>[^<]*<a href="/privacy" hreflang="ar">[^<]+</a>[^<]*<a href="/en/privacy" hreflang="en">`))
      expect(html, p.file).toContain('<a class="lang" href="/privacy" lang="ar" hreflang="ar">العربية</a>')
      expect(html, p.file).toContain('<a class="lang" href="/en/privacy" lang="en" hreflang="en">English</a>')
    }
    // The Arabic and English pages list the eight.
    for (const f of ['privacy.html', 'en/privacy.html']) for (const p of MACHINE) expect(read(f), `${f} → ${p.url}`).toContain(`<a href="${p.url}"`)
  })

  it('says what 1.2 sends: the weather from the device to Open-Meteo at 0.1°, and Quran Foundation’s fonts and recitations', () => {
    const weather = fs.readFileSync(path.join(ROOT, 'web/src/v2/home/sky/weather.ts'), 'utf8')
    expect(weather).toContain("export const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast'")
    expect(weather).toContain('const round1 = (x: number) => Math.round(x * 10) / 10')
    for (const p of POLICY) {
      const html = read(p.file)
      expect(html, p.file).toContain('href="https://open-meteo.com/en/terms"')
      expect(visibleText(html), p.file).toMatch(/0[.,]1°|٠٫١°|۰٫۱°|০\.১°/)
      expect(visibleText(html), p.file).toMatch(/90|٩٠|۹۰|৯০/)
    }
    // The hosts by name where the script allows Latin (the Arabic-script pages describe them without the host names).
    for (const p of POLICY.filter((x) => x.lang !== 'ar' && x.lang !== 'ur')) for (const host of ['verses.quran.foundation', 'download.quranicaudio.com', 'air-quality-api.open-meteo.com']) expect(visibleText(read(p.file)), `${p.file} ${host}`).toContain(host)
  })

  it('1.3: the sky is the default look, so no page says the weather goes only with a look other than «Original», and each names the dust', () => {
    const look = fs.readFileSync(path.join(ROOT, 'web/src/v2/home/sky/look.ts'), 'utf8')
    // since add-on 0072-add255 §2 the default is «السماء في المحراب», whose hero shows the weather too
    expect(look).toContain("export const HOME_LOOK_DEFAULT: HomeLook = 'mihrab'")
    const mihrab = fs.readFileSync(path.join(ROOT, 'web/src/v2/home/mihrab/MihrabHome.tsx'), 'utf8')
    expect(mihrab).toMatch(/weatherNow\(place\.lat, place\.lng/)
    const dust = fs.readFileSync(path.join(ROOT, 'web/src/v2/home/sky/dust.ts'), 'utf8')
    expect(dust).toContain("export const AIR_QUALITY = 'https://air-quality-api.open-meteo.com/v1/air-quality'")
    expect(dust).toContain('const round1 = (x: number) => Math.round(x * 10) / 10')
    expect(visibleText(read('privacy.html'))).not.toContain('إن اخترت مظهرًا غير «الأصلي»')
    expect(visibleText(read('en/privacy.html'))).not.toContain('if you choose a look other than «Original»')
    const DUST: Record<string, RegExp> = { ar: /غبار/, en: /dust/, ur: /گرد و غبار/, id: /debu/, ms: /debu/, tr: /toz/, fr: /poussière/, es: /polvo/, bn: /ধুলা/, hi: /धूल/ }
    for (const p of POLICY) expect(visibleText(read(p.file)), p.file).toMatch(DUST[p.lang])
  })

  it('no page keeps the old claim that the location stays on the device, now that an approximate area leaves it for the weather', () => {
    // The 25 October line, and the app's own short line in each language (web/src/i18n/<lang>.ts `privacyBody`), when
    // they open a sentence or an item unqualified.
    const OLD: Record<string, RegExp> = {
      ar: /(^|[.،:]\s|<li>)\s*و?موقعك يبقى على جهازك/,
      en: /(^|[.;:]\s|<li>)\s*your location stays on your device/i,
      ur: /(^|[۔؛:]\s|<li>)\s*آپ کا مقام آپ کے آلے پر ہی رہتا ہے/,
      id: /(^|[.;:]\s|<li>)\s*lokasi anda tetap di perangkat anda/i,
      ms: /(^|[.;:]\s|<li>)\s*lokasi anda kekal (pada|dalam) peranti anda/i,
      tr: /(^|[.;:]\s|<li>)\s*konumunuz cihazınızda kalır/i,
      fr: /(^|[.;:]\s|<li>)\s*votre position reste sur votre appareil/i,
      es: /(^|[.;:]\s|<li>)\s*tu ubicación se queda en tu dispositivo/i,
      bn: /(^|[।;:]\s|<li>)\s*আপনার অবস্থান আপনার ডিভাইসেই থাকে/,
      hi: /(^|[।;:]\s|<li>)\s*आपका स्थान आपके डिवाइस पर ही रहता है/,
    }
    for (const p of POLICY) {
      const html = read(p.file)
      expect(html, p.file).not.toMatch(OLD[p.lang])
      // «In short»'s location item names the approximate area that leaves the device.
      const short = html.slice(html.indexOf('id="p-short"'), html.indexOf('id="p-device"'))
      expect(short, p.file).toMatch(/تقريبي|approximate|تخمینی|perkiraan|anggaran|yaklaşık|approximative|aproximada|আনুমানিক|अनुमानित/)
      // The app's own line in «عن التطبيق» says the precise location stays (the policy pages' own word in each language).
      const line = fs.readFileSync(path.join(ROOT, `web/src/i18n/${p.lang}.ts`), 'utf8').match(/privacyBody: "([^"]+)"/)![1]
      expect(line, `${p.lang}.privacyBody`).not.toMatch(OLD[p.lang])
      expect(line, `${p.lang}.privacyBody`).toMatch(/الدقيق|precise|درست|persis|tepat|tam konumunuz|exacte|exacta|সঠিক|सटीक/)
    }
  })
})

describe('what the policy says matches the server and the app', () => {
  const ar = visibleText(read('privacy.html'))
  const en = visibleText(read('en/privacy.html'))

  it('the server keeps no request log: env.next has no invocation logs, and its few console lines hold nothing of the user', () => {
    // «لا نحفظ عنوان جهازك» / "We keep neither your device's internet address…" and docs/PRIVACY.md «لا سجلات تحتوي …
    // العناوين»: Workers Logs' invocation logs would keep each request's URL (a mosque cell) and metadata for 7 days.
    const cfg = parseJsonc(fs.readFileSync(path.join(ROOT, 'worker/wrangler.jsonc'), 'utf8')) as { env: { next: { observability: unknown } } }
    expect(cfg.env.next.observability).toEqual({ enabled: true, logs: { invocation_logs: false } })
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.ts$/.test(e.name) ? [path.join(d, e.name)] : []))
    const lines = walk(path.join(ROOT, 'worker/src')).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').filter((l) => /\bconsole\.(log|info|warn|error|debug)\(/.test(l)).map((l) => `${path.relative(ROOT, f)}: ${l.trim()}`))
    expect(lines.length).toBeGreaterThan(0)
    for (const l of lines) {
      expect(l, l).toMatch(/console\.log\(JSON\.stringify\(\{ evt: '[a-z_]+'/)
      expect(l.replace(/^[^:]+: /, ''), l).not.toMatch(/\b(q|nq|question|note|text|cell|lat|lng|ip|ipHash|ip_hash|headers|request|body|url|endpoint)\b/)
    }
  })

  it('the Arabic pages write no Latin letters but the link «English» (CLAUDE.md §8, as the app writes «كلاودفلير»)', () => {
    // Urdu's page too: the same rule for the other Arabic-script language the site carries.
    for (const f of OLD_HTML.filter((x) => pageLang(x) === 'ar' || pageLang(x) === 'ur')) {
      const text = visibleText(read(f)).replace(/&[a-z]+;/g, ' ')
      expect(text.replace('English', '').replaceAll(MAIL, ''), f).not.toMatch(/[A-Za-z]/)
    }
    expect(ar).toContain('«كلاودفلير»')
    expect(ar).toContain('نموذج «ويسبر» على منصة «كلاودفلير»')
  })

  it('names who receives the mosque cell and the mosque’s position, as the code sends them', () => {
    const mosques = fs.readFileSync(path.join(ROOT, 'worker/src/mosques.ts'), 'utf8')
    expect(mosques).toContain("const OVERPASS = 'https://overpass-api.de/api/interpreter'")
    expect(ar).toContain('خدمة «أوفرباس» لبيانات «أوبن ستريت ماب»')
    expect(en).toContain('The Overpass API service (overpass-api.de), which serves OpenStreetMap data')
    const dirs = fs.readFileSync(path.join(ROOT, 'web/src/daily/mosques.ts'), 'utf8')
    expect(dirs).toContain('https://maps.apple.com/?daddr=')
    expect(dirs).toContain('https://www.google.com/maps/dir/?api=1&destination=')
    expect(ar).toContain('خرائط أبل أو جوجل: حين تضغط «اتجاهات» تُفتح على موقع المسجد الذي اخترته')
    // Reply 0044 (Talal): the iPhone app searches Apple Maps on the phone, around the same cell (web/src/native/mosques.ts).
    expect(ar).toContain('يذهب هذا المربع من جوالك إلى أبل مباشرة، ولا يصل إلى خادمنا')
    expect(ar).toContain('خرائط أبل: في تطبيق آيفون يصلها مربع المساجد من جوالك مباشرة عند البحث، لا من خادمنا.')
    expect(en).toContain('The cell goes from your phone to Apple directly and never reaches our server.')
    expect(en).toContain('Apple Maps: in the iPhone app, it receives the mosques cell from your phone directly when you search, not from our server.')
    expect(fs.readFileSync(path.join(ROOT, 'web/src/native/mosques.ts'), 'utf8')).toContain("registerPlugin<Plugin>('MosqueSearch')")
    // Private.coffee stays off (reply 0044): the policy does not name it, and neither may the server use it by default.
    expect(ar + en).not.toMatch(/برايفت كوفي|Private\.coffee/)
    expect(mosques).toContain("env.OVERPASS_MIRROR === 'true'")
    expect(en).toContain('Apple Maps or Google Maps: when you press «Directions», it opens at the position of the mosque you chose')
  })

  it('counts what part د counts each day, and says how long the server keeps what it keeps', () => {
    expect(ar).toContain('وطلبات المساجد لمربع لم يُحفظ جوابه بعد')
    expect(en).toContain('and mosque lookups for a cell whose answer is not kept yet')
    expect(ar).toContain('ولاشتراكات التنبيهات حد يومي بمفتاح الجهاز اليومي نفسه')
    expect(en).toContain('Notification subscriptions have a daily limit under the same daily device key')
    // Apple guideline 5.1.1(i): retention (reply 0037 §4.1, worker/src/retention.ts): reports and messages six months,
    // the daily counts seven days, by the daily job; the rest has no end date; the mosque cache 7 days; a push row until off.
    expect([REPORT_MONTHS, USAGE_DAYS]).toEqual([6, 7])
    expect(RETENTION.map((r) => r.table)).toEqual(['usage_daily', 'source_reports', 'reports'])
    expect(ar).toContain('البلاغات ورسائل «تواصل معنا» تُحذف بعد ستة أشهر من تاريخها، والعدّ اليومي بمفتاحه يُحذف بعد سبعة أيام، بمهمة تعمل كل يوم')
    expect(en).toContain('reports and «Contact us» messages are deleted six months after their date, and the daily counts under their key after seven days, by a task that runs every day')
    expect(ar).toContain('تبقى دون مدة محددة، لأنها لا تدل على أحد')
    expect(en).toContain('are kept with no set end date, since none of it points to anyone')
    expect(ar).toContain('وللإجابات الجديدة حد في اليوم وحد في الدقيقة بالمفتاح نفسه')
    expect(en).toContain('New answers also have a daily and a per-minute limit under the same key')
    expect(fs.readFileSync(path.join(ROOT, 'worker/src/mosques.ts'), 'utf8')).toContain('const TTL = 7 * 86400')
    expect(ar).toContain('وجواب مربع المساجد يُحفظ أسبوعًا')
    expect(en).toContain('A mosque cell’s answer is kept for a week')
  })
})

describe('the support address (reply 0038)', () => {
  it.each(['support.html', 'en/support.html'])('%s: «راسلنا» / “Write to us” with a mailto link, above the form', (f) => {
    const html = read(f)
    const line = f.startsWith('en/')
      ? `<p>Write to us: <a href="mailto:${MAIL}">${MAIL}</a></p>`
      : `<p>راسلنا: <a href="mailto:${MAIL}" dir="ltr">${MAIL}</a></p>`
    expect(html).toContain(line)
    expect(html.indexOf(line)).toBeLessThan(html.indexOf('<form id="contact"'))
    expect(html.match(/mailto:/g)).toHaveLength(1)
    // Only this address, in the whole site.
    for (const file of HTML) for (const m of read(file).match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? []) expect(m, file).toBe(MAIL)
  })

  it('the privacy policy names it as the contact, and says an e-mail is held by Google (Gmail), not on our server', () => {
    const ar = visibleText(read('privacy.html'))
    const en = visibleText(read('en/privacy.html'))
    expect(ar).toContain(`إن راسلتنا على ${MAIL} فرسالتك وعنوان بريدك عند «جوجل» في خدمة «جيميل»، لا في خادمنا.`)
    expect(ar).toContain(`ولأي سؤال عن الخصوصية راسلنا على ${MAIL}`)
    expect(en).toContain(`If you write to us at ${MAIL} , your message and your e-mail address are held by Google, in its Gmail service, not on our server.`)
    expect(en).toContain(`For any question about privacy, write to us at ${MAIL} , or`)
    for (const f of ['privacy.html', 'en/privacy.html']) expect(read(f)).toContain(`href="mailto:${MAIL}"`)
    // A mailto link needs nothing from the CSP, which stays as it is (the _headers test above).
    expect(read('_headers')).not.toMatch(/mailto|gmail/i)
  })
})

describe('the support form', () => {
  it.each(['support.html', 'en/support.html'])('%s: one note of up to 500 characters, no name or e-mail field', (f) => {
    const html = read(f)
    expect(html.match(/<textarea\b[^>]*>/g)).toHaveLength(1)
    expect(html).toMatch(new RegExp(`<textarea id="note"[^>]*maxlength="${NOTE_MAX}"`))
    expect(html).not.toMatch(/<input\b|type="email"|autocomplete="(name|email)"/)
    expect(html).toContain(f.startsWith('en/') ? 'Do not write your name or anything about yourself.' : 'لا تكتب اسمك ولا أي بيانات عنك.')
    expect(html).toContain('<script src="/assets/support.js" defer></script>')
  })

  it('sends exactly what /api/report accepts as a support message', () => {
    const js = read('assets/support.js')
    expect(js).toContain("JSON.stringify({ kind: 'support', note: text })")
    expect(js).toContain("api + '/api/report'")
    expect(js).toContain("credentials: 'omit'")
    expect(js).toContain("referrerPolicy: 'no-referrer'")
    expect(js).toMatch(/var MAX = 500\b/)
    expect(parseSourceReport({ kind: 'support', note: 'شكرًا على التطبيق' })).toEqual({ kind: 'support', loc: null, note: 'شكرًا على التطبيق' })
    expect(parseSourceReport({ kind: 'support', note: 'ب'.repeat(NOTE_MAX) })).not.toBeNull()
    expect(parseSourceReport({ kind: 'support', note: 'ب'.repeat(NOTE_MAX + 1) })).toBeNull()
    expect(parseSourceReport({ kind: 'support', note: '   ' })).toBeNull()
  })
})

describe('the app’s link to the privacy policy', () => {
  it('opens the policy in the interface language where the site has it, and the English page for every other language', () => {
    expect(sitePage('privacy', 'ar')).toBe('https://i-muslim-site.alkhammashtalal.workers.dev/privacy')
    // Add-on 0072-add158 §3.4: the ten of CLAUDE.md §4 each open their own page.
    expect([...PRIVACY_PAGE_LANGS].sort()).toEqual(LANGS.filter((x) => x !== 'ar').sort())
    for (const l of PRIVACY_PAGE_LANGS) {
      expect(sitePage('privacy', l), l).toBe(`https://i-muslim-site.alkhammashtalal.workers.dev/${l}/privacy`)
      expect(fs.existsSync(path.join(PUBLIC, l, 'privacy.html')), `site/public/${l}/privacy.html`).toBe(true)
      expect(resolve(new URL(sitePage('privacy', l)).pathname).file, l).toBe(path.join(PUBLIC, l, 'privacy.html'))
    }
    // Every other built interface language falls back to the English page.
    const others = INTERFACE_LANGS.filter((l) => l !== 'ar' && !PRIVACY_PAGE_LANGS.includes(l))
    expect(others.length).toBeGreaterThan(0)
    for (const l of others) {
      expect(fs.existsSync(path.join(PUBLIC, l, 'privacy.html')), `site/public/${l}/privacy.html`).toBe(false)
      expect(sitePage('privacy', l), l).toBe('https://i-muslim-site.alkhammashtalal.workers.dev/en/privacy')
    }
    // Support has its page in Arabic and English only.
    expect(sitePage('support', 'ar')).toBe(`${SITE_ORIGIN}/support`)
    for (const l of INTERFACE_LANGS.filter((x) => x !== 'ar')) {
      expect(sitePage('support', l), l).toBe(`${SITE_ORIGIN}/en/support`)
      if (l !== 'en') expect(fs.existsSync(path.join(PUBLIC, l, 'support.html')), `site/public/${l}/support.html`).toBe(false)
    }
    // The pages it opens exist, under the origin the site's own pages declare.
    expect(resolve(new URL(sitePage('privacy', 'ar')).pathname).file).toBe(path.join(PUBLIC, 'privacy.html'))
    expect(resolve(new URL(sitePage('privacy', 'de')).pathname).file).toBe(path.join(PUBLIC, 'en/privacy.html'))
    expect(resolve(new URL(sitePage('support', 'fr')).pathname).file).toBe(path.join(PUBLIC, 'en/support.html'))
    expect(read('privacy.html')).toContain(`hreflang="ar" href="${SITE_ORIGIN}/privacy"`)
  })

  it('has its label in the ten interface languages', () => {
    for (const l of LANGS) expect(SITE_LINKS[l].privacy.trim(), l).not.toBe('')
    expect(SITE_LINKS.ar.privacy).toBe('سياسة الخصوصية')
    expect(SITE_LINKS.en.privacy).toBe('Privacy policy')
  })

  it('sits in the settings as a plain link out: new browsing context, no opener, no referrer', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/components/Sheets.tsx'), 'utf8')
    expect(src).toMatch(/<a className="btn" href=\{sitePage\('privacy', lang\)\} target="_blank" rel="noopener noreferrer">\s*\{SITE_LINKS\[lang\]\.privacy\}/)
  })
})

describe('the link preview and the app link (add-on 0072-add285, Talal 4 Dec 23:25)', () => {
  const OG = `${SITE_ORIGIN}/assets/og-image.jpg`
  const png = (f: string) => { const b = fs.readFileSync(path.join(PUBLIC, f)); expect(b.subarray(1, 4).toString(), f).toBe('PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)] }
  const pages: [string, string, string][] = [
    ['index.html', '/', 'ar_SA'], ['privacy.html', '/privacy', 'ar_SA'], ['support.html', '/support', 'ar_SA'],
    ['en/privacy.html', '/en/privacy', 'en_US'], ['en/support.html', '/en/support', 'en_US'], ['app.html', '/app', 'ar_SA'],
    ['en/index.html', '/en/', 'en_US'], ['get.html', '/get', 'ar_SA'], ['en/get.html', '/en/get', 'en_US'],
  ]
  it.each(pages)('%s: the full og and twitter tags, one image of 1200×630, its own og:url', (f, url, locale) => {
    const h = read(f)
    for (const tag of ['og:type', 'og:site_name', 'og:title', 'og:description', 'og:image:alt', 'og:locale:alternate'])
      expect(h, `${f} ${tag}`).toMatch(new RegExp(`<meta property="${tag}" content="[^"]+">`))
    expect(h).toContain(`<meta property="og:url" content="${SITE_ORIGIN}${url}">`)
    expect(h).toContain(`<meta property="og:locale" content="${locale}">`)
    expect(h).toContain(`<meta property="og:image" content="${OG}">`)
    expect(h).toContain('<meta property="og:image:width" content="1200">')
    expect(h).toContain('<meta property="og:image:height" content="630">')
    expect(h).toContain('<meta name="twitter:card" content="summary_large_image">')
    expect(h).toContain(`<meta name="twitter:image" content="${OG}">`)
    for (const s of ['32', '48', '192', '512']) expect(h).toMatch(new RegExp(`<link rel="icon" href="/assets/(favicon-${s}|icon-${s})\\.png\\?v=0072-add285" sizes="${s}x${s}" type="image/png">`))
    expect(h).toContain('<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=0072-add285" sizes="180x180">')
    expect(h.match(/property="og:image"/g)).toHaveLength(1)
  })
  it('the image is a JPEG of 1200×630 under 600 KB (WhatsApp drops larger previews); the icons are PNGs of their sizes', () => {
    const b = fs.readFileSync(path.join(PUBLIC, 'assets/og-image.jpg'))
    expect(b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))).toBe(true)
    expect(b.length).toBeLessThan(600 * 1024)
    let i = 2, size: number[] = []
    while (i < b.length) { const m = b[i + 1], len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc2) { size = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; break } i += 2 + len }
    expect(size).toEqual([1200, 630])
    expect(png('assets/favicon-32.png')).toEqual([32, 32])
    expect(png('assets/favicon-48.png')).toEqual([48, 48])
    expect(png('assets/icon-192.png')).toEqual([192, 192])
    expect(png('assets/icon-512.png')).toEqual([512, 512])
    expect(png('assets/apple-touch-icon.png')).toEqual([180, 180])
    // The simplified mark of add285 (relay/w1/0072-review-queue/og285/mark-*.png), byte for byte.
    const sha = (f: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(PUBLIC, f))).digest('hex')
    expect(sha('assets/icon-192.png')).toBe('85d4629d22e6c90f43e7c2ee9cb5500fc3f189d77936adf683c45c7fd7b6febb')
    expect(sha('assets/apple-touch-icon.png')).toBe('cc5f5703cb4753be194f26173e5d97a57e447548eeee464fbdd38ac9df788e0a')
  })
  it('/app sends an iPhone to the App Store and a phone with the Play Store to it by assets/route.js, no meta refresh, and shows both buttons to the rest', () => {
    const h = read('app.html')
    expect(h).toContain('<title>حمّل تطبيق مسلم</title>')
    expect(h).not.toMatch(/http-equiv="refresh"/i)
    expect(h.match(/<script\b[^>]*>/g)).toEqual(['<script src="/assets/route.js" defer>'])
    expect(h).not.toMatch(/\sstyle=|\son[a-z]+=/)
    expect(h).toContain('<a class="btn btn-primary" data-store="app-store" href="https://apps.apple.com/app/id6822315551" rel="noopener noreferrer">افتح في آب ستور</a>')
    expect(h).toContain('<a class="btn" data-store="google-play" href="https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim" rel="noopener noreferrer">افتح في بلاي ستور</a>')
    expect(read('_redirects')).not.toMatch(/^\/get /m)
  })
})
