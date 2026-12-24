// The phone apps' fonts in WOFF2 alone (the coordinator, 21 Dec, the folder budget of add-on 0072-add160): web/vite.config.ts
// muslim-native-woff2-only drops the .woff fallback of every @font-face that lists the same font as .woff2 before it, in
// the native builds alone (WKWebView, iOS 15 and up; Android WebView 74 and up: WOFF2 in both), and the .woff files the
// CSS then no longer names. A .woff with no .woff2 before it stays.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const cfg = fs.readFileSync(path.join(__dirname, '../../web/vite.config.ts'), 'utf8')
const re = new RegExp(/const WOFF_AFTER_WOFF2 = \/(.+)\/g\n/.exec(cfg)![1], 'g')

describe('the native builds carry WOFF2 alone', () => {
  it('a @fontsource src loses its .woff fallback; a .woff alone stays', () => {
    const src = 'src:url(/assets/a-400-normal-X.woff2)format("woff2"),url(/assets/a-400-normal-Y.woff)format("woff")'
    expect(src.replace(re, '$1')).toBe('src:url(/assets/a-400-normal-X.woff2)format("woff2")')
    const spaced = "src: url(./b.woff2) format('woff2'), url(./b.woff) format('woff');"
    expect(spaced.replace(re, '$1')).toBe("src: url(./b.woff2) format('woff2');")
    const alone = 'src:url(/assets/c.woff)format("woff")'
    expect(alone.replace(re, '$1')).toBe(alone)
    const ttf = 'src:url(/assets/UthmanicHafs1-Ver13.ttf)format("truetype")'
    expect(ttf.replace(re, '$1')).toBe(ttf)
  })
  it('in the native builds only, and the .woff file leaves the bundle only when nothing names it', () => {
    expect(cfg).toContain('      native && woff2Only,\n')
    expect(cfg).toMatch(/a\.fileName\.endsWith\('\.woff'\) && !text\.includes\(path\.basename\(a\.fileName\)\)\) delete bundle\[a\.fileName\]/)
  })
})
