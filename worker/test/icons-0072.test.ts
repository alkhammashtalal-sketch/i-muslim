// The web app's and the site's icons are the approved app icon «المورّقة» scaled down (add-on 0072-add88;
// scripts/icons/web-icons-0072.mjs): each committed file's pixels equal a fresh Lanczos-3 downscale of
// web/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon.png at the file's own size, the 1024 is the source byte for
// byte, no file is the old drawn icon, and the links carry the new cache-busting ?v=.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { OLD_MD5, ROOT, SOURCE, SOURCE_MD5, TARGETS, decodePng, lanczos, md5, source } from '../../scripts/icons/web-icons-0072.mjs'

const bytes = (f: string) => fs.readFileSync(path.join(ROOT, f))
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const V = '?v=0072-add88'

// The files as committed (add-on 0072-add88): file md5, then the md5 of their decoded RGB pixels.
const COMMITTED: Record<string, [string, string]> = {
  'web/public/icons/icon-1024.png': ['9d991f2ffa939529aae8293154a0cd67', 'd02d62dd49905f8bfed9eccd447ab951'],
  'web/public/icons/icon-512.png': ['c5e7e8673bb46b2885ed0e8d2dbe7e1d', '41c124efebe0afdb059b68b08ed4864d'],
  'web/public/icons/icon-maskable-512.png': ['c5e7e8673bb46b2885ed0e8d2dbe7e1d', '41c124efebe0afdb059b68b08ed4864d'],
  'web/public/icons/icon-192.png': ['dbb93355413364a2ca277dd0926eb149', 'f5f26b4b35ecec8d8c9998132307a90b'],
  'web/public/icons/apple-touch-icon.png': ['a301dde4b3e45be7f73dda2f85477135', 'dbfd82fd7550db7b74b36101b1c0ff6f'],
  'site/public/assets/icon-192.png': ['dbb93355413364a2ca277dd0926eb149', 'f5f26b4b35ecec8d8c9998132307a90b'],
  'site/public/assets/apple-touch-icon.png': ['a301dde4b3e45be7f73dda2f85477135', 'dbfd82fd7550db7b74b36101b1c0ff6f'],
}

describe('the web and site icons: the approved app icon scaled down (add-on 0072-add88)', () => {
  it('the source is the approved icon, the same bytes as the Android one', () => {
    expect(md5(bytes(SOURCE))).toBe(SOURCE_MD5)
    expect(md5(bytes('web/android/icon/icon-default.png'))).toBe(SOURCE_MD5)
    expect(TARGETS.map((t) => t.file).sort()).toEqual(Object.keys(COMMITTED).sort())
  })

  it('each icon is a fresh Lanczos-3 downscale of AppIcon.png at its own size: the same pixels, 8-bit RGB, square', () => {
    const { img } = source()
    const fresh = new Map<number, Buffer>()
    for (const { file, size } of TARGETS) {
      if (!fresh.has(size)) fresh.set(size, lanczos(img, size).px)
      const got = decodePng(bytes(file))
      expect([got.w, got.h], file).toEqual([size, size])
      // The add-on's check: the downscale's md5 (its pixels, which do not depend on the PNG encoder) is the file's.
      expect(md5(got.px), file).toBe(md5(fresh.get(size)!))
      expect([md5(bytes(file)), md5(got.px)], file).toEqual(COMMITTED[file])
    }
    // The 1024 is the approved file itself, not re-encoded.
    expect(bytes('web/public/icons/icon-1024.png').equals(bytes(SOURCE))).toBe(true)
  })

  it('no icon or logo file under web/public and site/public is the old drawn icon', () => {
    const walk = (d: string): string[] =>
      fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]))
    const files = [...walk('web/public/icons'), ...walk('web/public/art'), ...walk('web/public/app-icons'), ...walk('site/public/assets')].filter((f) => f.endsWith('.png'))
    for (const f of files) expect(OLD_MD5, f).not.toContain(md5(bytes(f)))
    // No favicon.ico or .svg favicon to go stale.
    for (const d of ['web/public', 'site/public', 'site/public/assets']) expect(fs.readdirSync(path.join(ROOT, d)).filter((f) => /^favicon/.test(f)), d).toEqual([])
  })

  it('the icon links and the manifest carry the new ?v=', () => {
    for (const f of ['support.html', 'en/support.html', 'privacy.html', 'en/privacy.html', '404.html', 'en/404.html']) {
      const html = read(`site/public/${f}`)
      expect(html, f).toContain(`<link rel="icon" href="/assets/icon-192.png${V}" type="image/png">`)
      if (!f.endsWith('404.html')) expect(html, f).toContain(`<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png${V}">`)
    }
    // The home page of add-on 0072-add209 (the tour, as Talal approved it) links its own icon file and the site's
    // apple-touch-icon, with no ?v=; since add-on 0072-add277 (ج11) in each of the 32 languages, from the site's root.
    for (const f of ['index.html', ...fs.readdirSync(path.join(ROOT, 'site/public')).filter((d) => fs.existsSync(path.join(ROOT, 'site/public', d, 'index.html'))).map((d) => `${d}/index.html`)]) {
      const home = read(`site/public/${f}`)
      expect(home, f).toContain('<link rel="icon" href="/img/icon.webp">')
      expect(home, f).toContain('<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">')
    }
    const web = read('web/index.html')
    expect(web).toContain(`<link rel="icon" type="image/png" href="/icons/icon-192.png${V}" />`)
    expect(web).toContain(`<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png${V}" />`)
    const manifest = JSON.parse(read('web/pwa-manifest.json')) as { icons: { src: string; sizes: string }[] }
    for (const i of manifest.icons) {
      expect(i.src, i.src).toMatch(new RegExp(`^icons/icon-[a-z0-9-]+\\.png\\${V}$`))
      const file = `web/public/${i.src.slice(0, -V.length)}`
      expect(fs.existsSync(path.join(ROOT, file)), file).toBe(true)
      const { w, h } = decodePng(bytes(file))
      expect(i.sizes, file).toBe(`${w}x${h}`)
    }
  })

  it('the old icon\'s drawing script refuses to run', () => {
    expect(read('web/scripts/make-icons.mjs')).toContain("if (process.env.OLD_ICONS_AGAIN !== '1') throw new Error")
  })
})
