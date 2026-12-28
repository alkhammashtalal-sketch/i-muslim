// The site's build (add-on 0072-add277): everything the page says about the app comes from the app's code, and every
// language has its own page and preview. Static files only, written into site/public/ and committed (the site Worker
// serves files; nothing runs there):
//   node site/scripts/site-build.mjs          write
//   node site/scripts/site-build.mjs --check  write nothing; exit 1 if any file differs from what it would write
// It needs esbuild (worker/node_modules). What it writes:
//   facts.js            window.MUSLIM_FACTS: the 32 languages (shared/langs.ts), the books of the library
//                       (data/library.json), the card designs in the app's order (web/src/v2/cards/model.ts STYLES), the
//                       approved muezzins with their two short clips (web/public/sounds/manifest.json), the Play Store
//                       link (site/src/site-config.json, the one switch), which card pictures exist, and the languages
//                       that have the Ramadan page's picture (the tour shows that step only there).
//   audio/              those clips, copied byte for byte from web/public/sounds/ (decision 425; Doha: Public Domain).
//   i18n/<code>.json    «app»: the app's own words for what the site shows (adhan-strings.ts, muezzins.ts, the card
//                       design names of strings.ts styleName, «مظهر يومك», «صمّم صفحتك», the qudsi card's title), and
//                       the site's new texts of add277 (site/src/strings-277.json), merged in.
//   film/<code>.vtt     the film's subtitles in the 32 languages (site/src/film-captions.json), and its texts merged into
//                       i18n/ (site/src/strings-film.json). The film itself says where the app is found, so there are two
//                       cuts of it, and the Play Store's switch picks one: «today» (App Store and the web, the Play Store
//                       soon) while playStoreUrl is null, «play» (all three) once it is set.
//   app.js              its inline Arabic and English copy, from i18n/ar.json and i18n/en.json.
//   index.html, <code>/index.html   the home page in each of the 32 languages from site/src/home.html: its title,
//                       description, preview (og:*, img/og/<code>.jpg), hreflang, the fonts it needs first, the
//                       structured data (SoftwareApplication, no rating and no count), and its texts already written.
//   sitemap.xml         the 32 pages.
//   img/qr-play.svg     the Play Store's QR code, from the link in site/src/site-config.json.
//   privacy.html, <code>/privacy.html   written by hand, but for the line about the new «اسأل» (askLine below).
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import os from 'node:os'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = path.join(ROOT, 'site/public')
export const SITE = 'https://i-muslim-site.alkhammashtalal.workers.dev/'
export const APP_STORE = 'https://apps.apple.com/app/id6822315551'
/** The six languages the site has as a machine translation (i18n/ai/), not app interface languages. */
const AI = ['kk', 'kmr', 'ky', 'sq', 'tg', 'tk']
const RTL = new Set(['ar', 'ur', 'fa', 'ps', 'ku'])
const DIGITS = { ar: '٠١٢٣٤٥٦٧٨٩', fa: '۰۱۲۳۴۵۶۷۸۹', ur: '۰۱۲۳۴۵۶۷۸۹', ps: '۰۱۲۳۴۵۶۷۸۹', ku: '٠١٢٣٤٥٦٧٨٩', bn: '০১২৩৪৫৬৭৮৯' }
export const OG_LOCALE = { ar: 'ar_SA', en: 'en_US', ur: 'ur_PK', id: 'id_ID', ms: 'ms_MY', tr: 'tr_TR', fr: 'fr_FR', es: 'es_ES', bn: 'bn_BD', hi: 'hi_IN', fa: 'fa_IR', ru: 'ru_RU', zh: 'zh_CN', sw: 'sw_KE', ha: 'ha_NG', de: 'de_DE', ps: 'ps_AF', uz: 'uz_UZ', bs: 'bs_BA', so: 'so_SO', am: 'am_ET', yo: 'yo_NG', tl: 'tl_PH', ta: 'ta_IN', ml: 'ml_IN', ku: 'ku_IQ', th: 'th_TH', vi: 'vi_VN', ja: 'ja_JP', pt: 'pt_PT', it: 'it_IT', az: 'az_AZ' }
/** The scripts whose fonts the site carries, and the two files a page of that script needs first (ج2، ج3). */
/** The link preview of add-on 0072-add285 (Talal 4 Dec 23:25, live): one 1200×630 image with the app icon in the
 *  middle, and its approved words, for the Arabic and English pages; each other language keeps its own preview
 *  img/og/<code>.jpg in its own words (add-on 0072-add277 ج11). */
export const OG285 = {
  image: `${SITE}assets/og-image.jpg`,
  ar: { title: 'مسلم: تعلّم وتثقّف في الإسلام بلغتك', desc: 'قرآن وتفسير، وحديث بدرجته وشرحه، وأسماء الله الحسنى، والأذان والأذكار، واسأل بلغتك. مجاني، بلا حسابات ولا إعلانات.', alt: 'أيقونة تطبيق مسلم، وتحتها: تعلّم وتثقّف في الإسلام بلغتك' },
  en: { title: 'Muslim: learn about Islam in your language', desc: 'The Quran and its tafsir, hadith with its grade and explanation, the Beautiful Names of Allah, the adhan and adhkar, and ask in your language. Free, with no accounts and no ads.', alt: 'The Muslim app icon, with its Arabic line: learn about Islam in your language' },
}
export const ogImageOf = (code) => (OG285[code] ? OG285.image : `${SITE}img/og/${code}.jpg`)
const SCRIPT = { ar: 'arab', fa: 'arab', ps: 'arab', ku: 'arab', ur: 'urdu' }
const LATIN = new Set(['en', 'id', 'ms', 'tr', 'fr', 'es', 'sw', 'ha', 'de', 'bs', 'so', 'yo', 'tl', 'vi', 'pt', 'it', 'az', 'uz'])

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const json = (f) => JSON.parse(read(f))

/** The app's facts and words, from its code (site/scripts/app-facts.entry.ts, bundled here with esbuild). */
export async function appFacts() {
  const require = createRequire(path.join(ROOT, 'worker/package.json'))
  const esbuild = require('esbuild')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-facts-'))
  const out = path.join(dir, 'facts.mjs')
  await esbuild.build({ entryPoints: [path.join(ROOT, 'site/scripts/app-facts.entry.ts')], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' })
  const { facts } = await import(pathToFileURL(out).href)
  fs.rmSync(dir, { recursive: true, force: true })
  const packs = {}
  const pd = path.join(ROOT, 'web/src/i18n/packs')
  for (const f of fs.readdirSync(pd).filter((x) => x.endsWith('.json'))) packs[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(pd, f), 'utf8'))
  return facts(packs, json('web/public/sounds/manifest.json'))
}

const sorted = (o) => (Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, sorted(v)])) : o)
/** b merged into a: objects key by key (feats, steps, ch…), anything else replaced. */
function merge(a, b) {
  const o = { ...a }
  for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? merge(o[k], v) : v
  return o
}

/** Everything the build writes, as { path under site/public: Buffer|string }. */
export async function build() {
  const F = await appFacts()
  const cfg = json('site/src/site-config.json')
  if (!cfg.playStoreUrl) throw new Error('site/src/site-config.json: playStoreUrl is empty; the home page shows the Play Store button and its QR code beside the App Store (20 Dec)')
  const S = json('site/src/strings-277.json')
  const SF = json('site/src/strings-film.json')
  const CAP = json('site/src/film-captions.json')
  const files = {}
  // audio: the clips, byte for byte
  const clip = (p) => '/audio/' + path.basename(p)
  for (const m of F.muezzins)
    for (const k of ['opening', 'fajr']) for (const p of m[k].paths) files['audio/' + path.basename(p)] = fs.readFileSync(path.join(ROOT, 'web/public', p))
  const has = (f) => fs.existsSync(path.join(PUBLIC, f))
  const cut = cfg.playStoreUrl ? 'play' : 'today'
  for (const q of ['720', '1080'])
    if (!has(`film/muslim-${cut}-${q}.mp4`)) throw new Error(`site/public/film/muslim-${cut}-${q}.mp4 is missing: with the Play Store ${cfg.playStoreUrl ? 'open the site shows the cut that names it' : 'closed the site shows the cut that says «soon»'}. Both cuts of the film are kept in relay/assets/film/ on Talal's Mac; put the two files in site/public/film/ and remove the other cut's.`)
  const facts = {
    langs: F.langs,
    books: F.books,
    designs: F.designs,
    muezzins: F.muezzins.map((m) => ({ key: m.key, mosque: m.mosque, opening: m.opening.paths.map(clip), fajr: m.fajr.paths.map(clip) })),
    play: cfg.playStoreUrl || null,
    film: {
      dur: 93.2,
      lo: { u: `/film/muslim-${cut}-720.mp4`, t: 'video/mp4; codecs="avc1.64001f,mp4a.40.2"' },
      hi: { u: `/film/muslim-${cut}-1080.mp4`, t: 'video/mp4; codecs="avc1.640032,mp4a.40.2"' },
    },
    cards2x: F.designs.every((d) => [1, 2, 3].every((n) => has(`img/cards/${d}-${n}@2x.webp`))),
    thumbs: F.designs.every((d) => [1, 2, 3].every((n) => has(`img/cards/t/${d}-${n}.webp`))),
    ramadan: F.langs.filter((l) => has(`img/s/${l}-ramadan.webp`)),
  }
  files['facts.js'] =
    '/* Written by site/scripts/site-build.mjs from the app\'s code (add-on 0072-add277 §1.6); do not edit. */\n' +
    'window.MUSLIM_FACTS = ' + JSON.stringify(facts) + ';\n'

  // i18n: the app's words, then the new texts; the six machine languages take English's app words, then their own
  const T = {}
  for (const code of [...F.langs, ...AI]) {
    const f = AI.includes(code) ? `site/public/i18n/ai/${code}.json` : `site/public/i18n/${code}.json`
    let d = json(f)
    d = merge(d, { app: F.words[code] ?? F.words.en })
    if (S[code]) d = merge(d, S[code])
    if (SF[code]) d = merge(d, SF[code])
    T[code] = d
    files[f.replace('site/public/', '')] = JSON.stringify(d)
  }
  // film/<code>.vtt: the subtitles, on the times of the film's voice; the hadith in its published words with its source
  const at = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${(x % 60).toFixed(3).padStart(6, '0')}`
  for (const code of F.langs) {
    const cues = CAP.cues[code].split('|')
    const name = String(T[code].title).split(' · ')[0]
    if (cues.length !== CAP.times.length) throw new Error(`film-captions.json: ${code} has ${cues.length} lines, not ${CAP.times.length}`)
    const [words, src] = CAP.hadith[code]
    files[`film/${code}.vtt`] =
      'WEBVTT\n\n' +
      cues.map((c, i) => `${at(CAP.times[i][0])} --> ${at(CAP.times[i][1])}\n${c === '@' ? `${words}\n${src}${code === 'ar' ? '' : ' · HadeethEnc.com'}` : c.replaceAll('{n}', name)}\n`).join('\n')
  }
  // app.js: the inline copy
  const js = read('site/public/app.js')
  const line = js.split('\n').findIndex((l) => l.startsWith('var T = {ar: '))
  if (line < 0) throw new Error('app.js: no «var T = {ar: » line')
  const lines = js.split('\n')
  lines[line] = 'var T = {ar: ' + JSON.stringify(T.ar) + ', en: ' + JSON.stringify(T.en) + '};'
  files['app.js'] = lines.join('\n')

  // the pages
  const tpl = read('site/src/home.html')
  const urlOf = (c) => (c === 'ar' ? SITE : `${SITE}${c}/`)
  const hreflang = [...F.langs.map((c) => `<link rel="alternate" hreflang="${c}" href="${urlOf(c)}">`), `<link rel="alternate" hreflang="x-default" href="${SITE}">`].join('\n')
  for (const code of F.langs) {
    const t = T[code]
    const digits = (n) => (DIGITS[code] ? String(n).replace(/\d/g, (x) => DIGITS[code][x]) : String(n))
    const w = t.app ?? {}
    const fmt = (s) =>
      String(s).replace(/\{(books|muezzins|designs|langs|look|builder|qudsi)\}/g, (m, k) =>
        k === 'books' ? digits(F.books) : k === 'muezzins' ? digits(F.muezzins.length) : k === 'designs' ? digits(F.designs.length) : k === 'langs' ? digits(F.langs.length) : (w[k] ?? m),
      )
    const v = (k) => (t[k] !== undefined ? t[k] : T.en[k])
    const name = String(v('title')).split(' · ')[0]
    const preload = []
    const font = (f) => preload.push(`<link rel="preload" href="/fonts/${f}" as="font" type="font/woff2" crossorigin>`)
    // «/» opens in the visitor's language, not always Arabic: it preloads no font (a French phone would fetch Arabic
    // faces for nothing); each language's own page /<code>/ preloads its own
    if (code === 'ar') void 0
    else if (SCRIPT[code] === 'arab') font('amiri-arabic-700-normal.woff2'), font('ibm-plex-sans-arabic-arabic-400-normal.woff2')
    else if (SCRIPT[code] === 'urdu') font('ibm-plex-sans-arabic-arabic-400-normal.woff2')
    else if (LATIN.has(code)) font('amiri-latin-700-normal.woff2'), font('ibm-plex-sans-arabic-latin-400-normal.woff2')
    if (code !== 'ar' && code !== 'en') preload.push(`<link rel="preload" href="/i18n/${code}.json" as="fetch" crossorigin>`)
    const ld = {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name,
      url: urlOf(code),
      description: fmt(v('lead')),
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'iOS, Web',
      inLanguage: F.langs,
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      downloadUrl: APP_STORE,
      image: ogImageOf(code),
    }
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    let html = tpl
      .replaceAll('{{play_url}}', cfg.playStoreUrl)
      .replace('{{lang}}', code)
      .replace('{{dir}}', RTL.has(code) ? 'rtl' : 'ltr')
      .replaceAll('{{title}}', esc(fmt(v('title'))))
      .replace('{{desc}}', esc(fmt(v('lead'))))
      .replaceAll('{{og_title}}', esc(OG285[code]?.title ?? fmt(v('title'))))
      .replaceAll('{{og_desc}}', esc(OG285[code]?.desc ?? fmt(v('lead'))))
      .replaceAll('{{og_alt}}', esc(OG285[code]?.alt ?? name))
      .replace('{{og_locale_alt}}', code === 'ar' ? 'en_US' : 'ar_SA')
      .replaceAll('{{name}}', esc(name))
      .replaceAll('{{url}}', urlOf(code))
      .replace('{{og_locale}}', OG_LOCALE[code])
      .replaceAll('{{og_image}}', ogImageOf(code))
      .replace('{{hreflang}}', hreflang)
      .replace('{{preload}}', preload.join('\n'))
      .replace('{{jsonld}}', JSON.stringify(ld).replace(/</g, '\\u003c'))
    // the page's own texts, written in (no Arabic flash on /fr/, and a reader without script reads its language)
    html = html.replace(/(<([a-z0-9]+)\b[^>]*\bdata-t="([a-z_0-9]+)"[^>]*>)([^<]*)(<\/\2>)/g, (all, open, tag, key, inner, close) => {
      const val = v(key)
      return typeof val === 'string' ? open + esc(fmt(val)) + close : all
    })
    html = html.replace('<span id="langName">العربية</span>', `<span id="langName">${esc(t.name)}</span>`)
    // the privacy and support pages in the page's language where the site has them (ten for the policy, two for
    // support), else English's
    const priv = code === 'ar' ? '/privacy' : fs.existsSync(path.join(PUBLIC, code, 'privacy.html')) ? `/${code}/privacy` : '/en/privacy'
    html = html.replace('<a href="/privacy" data-t="f_priv">', `<a href="${priv}" data-t="f_priv">`).replace('<a href="/support" data-t="f_sup">', `<a href="${code === 'ar' ? '/support' : '/en/support'}" data-t="f_sup">`)
    html = html.replace(/aria-label="[^"]*" data-ta="([a-z_]+)"/g, (all, k) => (typeof v(k) === 'string' ? `aria-label="${esc(fmt(v(k)))}" data-ta="${k}"` : all))
    files[code === 'ar' ? 'index.html' : `${code}/index.html`] = html
  }
  files['sitemap.xml'] =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    F.langs.map((c) => `  <url><loc>${urlOf(c)}</loc>${F.langs.map((o) => `<xhtml:link rel="alternate" hreflang="${o}" href="${urlOf(o)}"/>`).join('')}</url>`).join('\n') +
    '\n</urlset>\n'
  {
    const { qrSvg } = await import(pathToFileURL(path.join(ROOT, 'scripts/qr/make-site-qr.mjs')).href)
    files['img/qr-play.svg'] = await qrSvg(cfg.playStoreUrl)
  }
  const flags = json('web/release-flags.json')
  const ask = flags[flags.ships].VITE_POLISH_ASK === 'on'
  for (const f of ['privacy.html', ...F.langs.map((c) => `${c}/privacy.html`)])
    if (fs.existsSync(path.join(PUBLIC, f))) files[f] = askLine(fs.readFileSync(path.join(PUBLIC, f), 'utf8'), ask)
  return { files, facts, F, T }
}
/** The policy says what the app does, exactly. Its line about the new «اسأل» (the recent questions and the kept answers on
 *  the device, and the buttons that clear them) is shown when the stores' build has that screen (VITE_POLISH_ASK in
 *  web/release-flags.json, the set that «ships»); until then it waits in the page as a comment. */
export function askLine(html, on) {
  const re = /<!-- with VITE_POLISH_ASK (?:-->)?(<li>.*<\/li>)(?: -->)?/
  if (!re.test(html)) throw new Error('the privacy page has lost its line about «اسأل»')
  return html.replace(re, (_, li) => (on ? `<!-- with VITE_POLISH_ASK -->${li}` : `<!-- with VITE_POLISH_ASK ${li} -->`))
}

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check')
  const { files } = await build()
  const diff = []
  for (const [f, body] of Object.entries(files)) {
    const p = path.join(PUBLIC, f)
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body)
    const same = fs.existsSync(p) && sha(fs.readFileSync(p)) === sha(buf)
    if (same) continue
    diff.push(f)
    if (!check) fs.mkdirSync(path.dirname(p), { recursive: true }), fs.writeFileSync(p, buf)
  }
  console.log(check ? (diff.length ? `differs: ${diff.join(', ')}` : 'up to date') : `wrote ${diff.length} file(s)${diff.length ? ': ' + diff.slice(0, 12).join(', ') + (diff.length > 12 ? ' …' : '') : ''}`)
  if (check && diff.length) process.exit(1)
}
