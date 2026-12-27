// Add-on 0072-add179 §3 (Talal, 17 November 10:42): every «Google Play» or «جوجل بلاي» shown becomes «بلاي ستور» in
// Arabic and «Play Store» in English, and the store's established name in each of the 32 languages, in the app and on
// the site; Google's badge gives way to the site's own button «حمّله من بلاي ستور». This is the grep that proves it: no
// such name, and no badge file, in anything shown — the site's pages, the app's strings in the 32 languages (every
// table, every pack, the native strings), the share images' store line, and the source of web/src, worker/src, shared
// and site/src outside its comments. Left out: code identifiers (googlePlay, data-store="google-play") and the store's
// own URL (play.google.com), which are never shown.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { ALL_LANGS, langEntry, PACK_LANGS } from '../../shared/langs'
import { registerPack } from '../../web/src/i18n/pack-core'
import { flatten, loadTables } from '../../scripts/i18n/pack-lib'
import { APP_STORE_URL, appInviteText, PLAY_STORE_NAME, shareLinkOf, storeLink, storeName } from '../../web/src/native/share-text'
import { storeMark } from '../../web/src/v2/reading/store-mark'
// @ts-expect-error the site's plain JavaScript module (no types)
import { playButton } from '../../site/src/stores.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

/** Google's store by its old names, in any case and spacing, in the scripts the app and the site are written in. */
const OLD = /google\s*play|جوجل\s*بلاي|غوغل\s*بلاي|قوقل\s*بلاي|گوگل\s*پلے|گوگل\s*پلی|গুগল\s*প্লে|गूगल\s*प्ले|гугл\s*плей|google\s*プレイ|谷歌\s*play/i
/** The same in source code, where camelCase identifiers (googlePlay) are not names: the words apart, as shown. */
const OLD_SHOWN = /Google Play|GOOGLE PLAY|جوجل\s*بلاي|غوغل\s*بلاي|قوقل\s*بلاي|گوگل\s*پلے|گوگل\s*پلی/
/** Google's badge as a file, wherever an image could be served from. */
const BADGE = /google[-_ ]?play|play[-_ ]?badge|badge[-_ ]?play|get[-_ ]?it[-_ ]?on/i

const walk = (dir: string, keep: (f: string) => boolean, out: string[] = []): string[] => {
  const abs = path.join(ROOT, dir)
  if (!fs.existsSync(abs)) return out
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === 'build' || e.name === 'Pods' || e.name.startsWith('.')) continue
      walk(rel, keep, out)
    } else if (keep(rel)) out.push(rel)
  }
  return out
}
/** Source without its comments (block comments, and line comments not inside a URL), so the notes that say what was
 *  renamed are not counted; what is left is what the code can show. */
const uncommented = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\'"`])\/\/.*$/gm, '$1')
const hits = (files: string[], re: RegExp, prep: (s: string) => string = (s) => s) =>
  files.flatMap((f) => {
    const m = prep(read(f)).match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))
    return m ? [`${f}: ${[...new Set(m)].join(', ')}`] : []
  })

describe('the grep: no «Google Play» or «جوجل بلاي» shown anywhere', () => {
  it('the site: every page, its styles and scripts, comments too; no badge file', () => {
    const pages = walk('site/public', (f) => /\.(html|css|js|json|txt|webmanifest|svg)$/.test(f) || f.endsWith('_headers') || f.endsWith('_redirects'))
    expect(pages.length).toBeGreaterThan(15)
    // (the live card's script carries the languages' table, whose key `googlePlay` no page shows: shared/langs.ts `store`)
    expect(hits(pages, OLD, (x) => x.replace(/\bgooglePlay:/g, ''))).toEqual([])
    expect(hits(walk('site/src', (f) => /\.(js|mjs|ts)$/.test(f)), OLD_SHOWN, uncommented)).toEqual([])
    expect(hits(walk('site/scripts', (f) => /\.(js|mjs|ts)$/.test(f)), OLD_SHOWN, uncommented)).toEqual([])
    expect(walk('site/public', (f) => BADGE.test(path.basename(f)))).toEqual([])
    // no image on any page stands for a store: the two stores are the site's own pills, words alone (the home page of
    // add-on 0072-add209 carries a QR code of the App Store link, class "qr", a code and not a badge)
    for (const f of walk('site/public', (f) => f.endsWith('.html'))) expect(read(f).replace(/<img class="qr" src="\/?img\/qr-(appstore|play|web)\.svg"[^>]*>/g, '').match(/<img\b[^>]*(play|badge|store)[^>]*>/gi), f).toBeNull()
  })

  it('the Play Store button of the site, both shapes, both languages: the site’s pill with «بلاي ستور» / «Play Store»', () => {
    const PLAY = 'https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim'
    expect(playButton('ar', PLAY)).toBe(`<a class="btn" data-store="google-play" href="${PLAY}" rel="noopener noreferrer">حمّله من بلاي ستور</a>`)
    expect(playButton('en', PLAY)).toBe(`<a class="btn" data-store="google-play" href="${PLAY}" rel="noopener noreferrer">Download on the Play Store</a>`)
    expect(playButton('ar', null)).toBe('<span class="btn" data-store="google-play" role="link" aria-disabled="true">بلاي ستور: قيد الاختبار</span>')
    expect(playButton('en', null)).toBe('<span class="btn" data-store="google-play" role="link" aria-disabled="true">Play Store: in testing</span>')
    // the same pill as the App Store's «حمّله من آب ستور», never an image
    for (const b of [playButton('ar', PLAY), playButton('en', PLAY), playButton('ar', null), playButton('en', null)]) {
      expect(b).toMatch(/^<(a|span) class="btn" /)
      expect(b).not.toMatch(/<img|<svg|background-image/)
      expect(b.replace(/href="[^"]*"|data-store="[^"]*"/g, '')).not.toMatch(OLD)
    }
    expect(read('site/public/get.html')).toContain('حمّله من آب ستور')
    // The home page: «حمّله من» over the App Store's name and over «بلاي ستور», no «قيد الاختبار» mark since 20 Dec.
    const home = read('site/public/index.html')
    expect(home).toContain('<small data-t="as_small">حمّله من</small><b>App Store</b>')
    expect(home).toContain('<small data-t="play_small">حمّله من</small><b data-t="play">بلاي ستور</b>')
    expect(home).not.toMatch(/play_state|قيد الاختبار/)
  })

  it('the app: every interface string in the 32 languages, the packs and the data files they translate', async () => {
    const tables = [...(await loadTables()).values()]
    expect(tables.length).toBeGreaterThan(80)
    const bad: string[] = []
    for (const t of tables)
      for (const [lang, v] of Object.entries(t.base))
        for (const [k, s] of Object.entries(flatten(v))) if (OLD.test(s)) bad.push(`${t.id} ${lang}.${k}: ${s}`)
    for (const f of fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => f.endsWith('.json'))) {
      const pack = JSON.parse(read(`web/src/i18n/packs/${f}`)) as Record<string, unknown>
      for (const [id, table] of Object.entries(pack)) {
        if (id === '_meta') continue
        for (const [k, s] of Object.entries(flatten(table))) if (OLD.test(s)) bad.push(`${f} ${id} ${k}: ${s}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('the app’s source outside comments, the Worker, the shared code, the web build’s page and public files', () => {
    const src = [
      ...walk('web/src', (f) => /\.(ts|tsx|json|css|html)$/.test(f) && !f.includes('/i18n/packs/')),
      ...walk('worker/src', (f) => /\.(ts|json)$/.test(f)),
      ...walk('shared', (f) => /\.(ts|json)$/.test(f)),
      'web/index.html',
    ]
    expect(src.length).toBeGreaterThan(300)
    expect(hits(src, OLD_SHOWN, uncommented)).toEqual([])
    expect(hits(walk('web/public', (f) => /\.(json|html|js|webmanifest|txt|xml)$/.test(f) && !/\/(sharh|data|quran|hadith|names)\//.test(f)), OLD)).toEqual([])
    expect(walk('web/public', (f) => BADGE.test(path.basename(f)))).toEqual([])
    expect(walk('design', (f) => BADGE.test(path.basename(f)))).toEqual([])
  })

  it('the native strings the phones show (Android resources, iOS strings, read only)', () => {
    const files = [...walk('web/android/app/src/main/res', (f) => f.endsWith('.xml')), ...walk('web/ios/App/App', (f) => /\.(strings|stringsdict|plist)$/.test(f))]
    expect(files.length).toBeGreaterThan(0)
    expect(hits(files, OLD)).toEqual([])
  })
})

describe('the store’s name in each language (share-text.ts PLAY_STORE_NAME)', () => {
  // the 22 later languages read their packs, as the app does once one is chosen
  beforeAll(() => {
    for (const l of PACK_LANGS) registerPack(l, JSON.parse(read(`web/src/i18n/packs/${l}.json`)))
  })
  it('«بلاي ستور» and «Play Store», and every one of the 32 its own, in its own script but the brand word Google keeps', () => {
    expect(PLAY_STORE_NAME.ar).toBe('بلاي ستور')
    expect(PLAY_STORE_NAME.en).toBe('Play Store')
    for (const l of ALL_LANGS) {
      const n = PLAY_STORE_NAME[l]
      expect(n.trim(), l).not.toBe('')
      expect(n, l).not.toMatch(OLD)
      const e = langEntry(l)!
      const latin = /[A-Za-z]/.test(e.native)
      // the languages not written in Latin letters keep none, but «Play» where Google's own label keeps it
      if (!latin) expect(n.replace(/^Play(?= )/, ''), l).not.toMatch(/[A-Za-z]/)
    }
  })

  it('the share images’ store line: the App Store as before; on Android, once the Play Store has the app, its name', () => {
    const PLAY = 'https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim'
    expect(storeLink(true, PLAY)).toEqual({ url: PLAY, store: 'Play Store' })
    for (const l of ALL_LANGS) {
      expect(storeName('App Store', l)).toBe('App Store')
      expect(storeName('Play Store', l)).toBe(PLAY_STORE_NAME[l])
      const m = storeMark(l, true, PLAY)
      expect(m.line, l).not.toMatch(OLD)
      expect(m.line.endsWith(PLAY_STORE_NAME[l]), l).toBe(true)
      expect(m.url).toBe('https://i-muslim-site.alkhammashtalal.workers.dev/get')
      expect(storeMark(l, false, PLAY).line.endsWith('App Store'), l).toBe(true)
    }
    expect(storeMark('ar', true, PLAY).line).toBe('«مسلم» · بلاي ستور')
    // the invitation of «شارك تطبيق مسلم» follows the same store
    expect(appInviteText('x', shareLinkOf(true))).toBe(`x\n${PLAY}`)
    expect(appInviteText('x', shareLinkOf(true, null, null))).toBe(`x\n${APP_STORE_URL}`)
  })
})
