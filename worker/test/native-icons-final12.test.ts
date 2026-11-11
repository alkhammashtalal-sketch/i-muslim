// final-1.2 decision 5 (add-on 0072-add163 §٦, the window's recommendation): the web page's large icons leave the
// app's copy of public/ (about 1.4 MB). The web build keeps them (the manifest, the store icon scripts read
// web/public itself); the app keeps the three it shows: icon-512 (the lock screen's artwork), icon-192 and
// apple-touch-icon (index.html).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { NATIVE_DROPPED_ICONS } from '../../web/native-build'

const ROOT = path.resolve(import.meta.dirname, '../..')
const WEB = path.join(ROOT, 'web')

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]))
}

describe('the web icons out of the app (final-1.2 decision 5)', () => {
  it('the two large ones, and only them', () => {
    expect([...NATIVE_DROPPED_ICONS]).toEqual(['icon-1024.png', 'icon-maskable-512.png'])
    for (const f of NATIVE_DROPPED_ICONS) expect(fs.existsSync(path.join(WEB, 'public/icons', f))).toBe(true)
  })
  it('nothing the app runs names them', () => {
    const app = [...files(path.join(WEB, 'src')).filter((f) => /\.(tsx?|css|js|html)$/.test(f)), path.join(WEB, 'index.html')]
    for (const f of app) {
      const text = fs.readFileSync(f, 'utf8')
      for (const icon of NATIVE_DROPPED_ICONS) expect(text.includes(`icons/${icon}`), `${path.relative(ROOT, f)} names ${icon}`).toBe(false)
    }
    // the three the app shows are still named where they are used
    expect(fs.readFileSync(path.join(WEB, 'src/quran/media-session.ts'), 'utf8')).toContain('/icons/icon-512.png')
    expect(fs.readFileSync(path.join(WEB, 'index.html'), 'utf8')).toMatch(/icons\/icon-192\.png[\s\S]*icons\/apple-touch-icon\.png/)
  })
  it('removed in the native build only (the native shell plugin)', () => {
    const config = fs.readFileSync(path.join(WEB, 'vite.config.ts'), 'utf8')
    const shell = config.slice(config.indexOf("name: 'muslim-native-shell'"), config.indexOf('return {', config.indexOf("name: 'muslim-native-shell'")))
    expect(shell).toContain("for (const f of NATIVE_DROPPED_ICONS) fs.rmSync(path.resolve(here, 'dist/icons', f), { force: true })")
  })
})
