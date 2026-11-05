// Android 10's built-in web view, WebView 74 (add-on 0072-add122 §5): the Android build alone is lowered to Chrome 74
// (web/vite.config.ts with MUSLIM_NATIVE_PLATFORM=android), its CSS gets Chrome 74's fallbacks (web/android-css74.ts),
// and web/src/native/android/webview74-polyfills.js fills in what core-js has no polyfill for. The iPhone's build is
// left as it is.
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { css74, GATE, insetLonghands, parse, plainValue, print, reads74, rewriteSelector, splitWords, UA74 } from '../../web/android-css74'

const ROOT = path.resolve(import.meta.dirname, '../..')
const WEB = path.join(ROOT, 'web')
const read = (p: string) => fs.readFileSync(path.join(WEB, p), 'utf8')
const POLYFILLS = read('src/native/android/webview74-polyfills.js')

describe('the Android build for WebView 74, apart from the iPhone build', () => {
  const pkg = JSON.parse(read('package.json'))
  it('build:native:android is build:native with MUSLIM_NATIVE_PLATFORM=android, and build:native is as it was', () => {
    expect(pkg.scripts['build:native:android']).toBe(pkg.scripts['build:native'].replace('vite build --mode native', 'MUSLIM_NATIVE_PLATFORM=android vite build --mode native'))
    expect(pkg.scripts['build:native']).not.toContain('MUSLIM_NATIVE_PLATFORM')
    expect(pkg.devDependencies['@vitejs/plugin-legacy']).toMatch(/^\d+\.\d+\.\d+$/)
  })
  it('vite.config.ts: plugin-legacy, the CSS pass and the mark only when the native build is for Android', () => {
    const cfg = read('vite.config.ts')
    expect(cfg).toContain("const androidLegacy = native && process.env.MUSLIM_NATIVE_PLATFORM === 'android'")
    expect(cfg).toContain("const ANDROID_WEBVIEW = 'chrome>=74'")
    expect(cfg).toMatch(/androidLegacy &&\s+legacy\(\{\s+modernTargets: ANDROID_WEBVIEW,\s+modernPolyfills: true,\s+renderLegacyChunks: false,/)
    expect(cfg).toContain('androidLegacy && androidHtml')
    expect(cfg).toContain('androidLegacy && androidCss')
  })
  it('android-build.sh refuses an app copied from the iPhone build', () => {
    const sh = read('scripts/android-build.sh')
    expect(sh).toContain(`grep -q '<meta name="muslim-build" content="android-chrome74" />' "$INDEX"`)
    expect(sh).toContain('npm run build:native:android && npm run cap:sync:android')
  })
  it('the new build dependency is in the components register', () => {
    expect(fs.readFileSync(path.join(ROOT, 'docs/COMPONENTS.csv'), 'utf8')).toMatch(/^library,@vitejs\/plugin-legacy 8\.2\.3 .*,MIT$/m)
  })
})

describe('android-css74.ts', () => {
  it('reads and writes a minified style sheet unchanged', () => {
    const css = '@charset "UTF-8";@font-face{font-family:X;src:url(a.woff2)}.a{content:"}{;"}@media (min-width:1px){.b{color:red}@supports (display:grid){.c{top:0}}}@keyframes k{0%{opacity:0}to{opacity:1}}'
    expect(print(parse(css))).toBe(css)
  })
  it('knows the selectors Chrome 74 drops a rule for', () => {
    for (const s of ['.a:focus-visible', ':is(.a,.b) .c', '.a:where(.b)', '.a:has(.b)', '.a:not(.b.c)', '.a:not(.b,.c)', 'li::marker']) expect(reads74(s), s).toBe(false)
    for (const s of ['.a', '.a:not(.b)', '.a:not(:lang(ar)):not(:lang(he))', '.a:-webkit-any(.b,.c)', 'a[href^="x"]::before']) expect(reads74(s), s).toBe(true)
  })
  it('writes :is() of compound parts out, and :not() of a list as :not() of each (never inside :not)', () => {
    expect(rewriteSelector(':is(#a,#b) .x')).toEqual(['#a .x', '#b .x'])
    expect(rewriteSelector('.t:not(:-webkit-any(:lang(ar),:lang(ur))):before')).toEqual(['.t:not(:lang(ar)):not(:lang(ur)):before'])
    expect(rewriteSelector('.t:not(:is(:lang(ar),:lang(ur)))')).toEqual(['.t:not(:lang(ar)):not(:lang(ur))'])
    expect(rewriteSelector('.a:not(:is(.b.c,.d))')).toEqual(['.a:not(:is(.b.c,.d))'])
    expect(rewriteSelector('.a :is(svg,svg *)')).toEqual(['.a :is(svg,svg *)'])
  })
  it('gives plain values for min(), max(), clamp(), dvh and color-mix() of two colours', () => {
    expect(plainValue('max(16px, env(safe-area-inset-top)) 16px')).toBe('16px 16px')
    expect(plainValue('min(62vw,260px)')).toBe('62vw')
    expect(plainValue('min(100vw - 104px,340px)')).toBe('calc(100vw - 104px)')
    expect(plainValue('min(.8125rem,15cqi)')).toBe('.8125rem')
    expect(plainValue('max(30px,min(10vw,46px))')).toBe('30px')
    expect(plainValue('clamp(1rem,4vw,2rem)')).toBe('4vw')
    expect(plainValue('calc(100dvh - 120px)')).toBe('calc(100vh - 120px)')
    expect(plainValue('minmax(0,1fr)')).toBe('minmax(0,1fr)')
    expect(plainValue('color-mix(in srgb, var(--gold-dark) 80%, var(--text))')).toBe('var(--gold-dark)')
    expect(plainValue('1px solid color-mix(in srgb, var(--gold) 45%, transparent)')).toBe('1px solid color-mix(in srgb, var(--gold) 45%, transparent)')
  })
  it('adds fallbacks before the declaration, a Chrome 74 copy behind GATE, and the polyfill marks', () => {
    expect(css74('.a{width:min(62vw,260px)}')).toBe('.a{width:62vw;width:min(62vw,260px)}')
    expect(css74('.a{inset:0}')).toBe('.a{top:0;right:0;bottom:0;left:0;inset:0}')
    expect(css74('.a,.b:focus-visible{color:red}')).toBe(`.a,.b:focus-visible{color:red}${GATE}{.a{color:red}}`)
    expect(css74('.d{aspect-ratio:1200/865;background:red}')).toBe('.d{--ar74:1.387283 height;aspect-ratio:1200/865;background:red}')
    expect(css74('.t{aspect-ratio:3/4;height:38vh}')).toBe('.t{--ar74:0.75 width;aspect-ratio:3/4;height:38vh}')
    expect(css74('@media (width>=1px){.f{display:flex;gap:4px}}')).toBe('@media (width>=1px){.f{--gap74:1;display:flex;gap:4px}}')
    expect(css74('.a{color:red;gap:normal}')).toBe('.a{color:red;gap:normal}')
    expect(UA74.startsWith(GATE)).toBe(true)
  })
  // add-on 0072-add141 §1: an inset of calc(… env(…)) was cut at the spaces inside its brackets, which left one open in
  // the Android build: Chrome 74 then dropped every rule after it.
  it('splits a value into words at its top-level spaces only, whatever the depth of its brackets', () => {
    expect(splitWords('auto 12px calc(12px + env(safe-area-inset-bottom))')).toEqual(['auto', '12px', 'calc(12px + env(safe-area-inset-bottom))'])
    expect(splitWords('  0   calc(1px + max(2px, env(a, 3px)))  ')).toEqual(['0', 'calc(1px + max(2px, env(a, 3px)))'])
    expect(splitWords('calc(var(--a) * (1 + 2)) 4px')).toEqual(['calc(var(--a) * (1 + 2))', '4px'])
    expect(splitWords('url("a b.png") 0')).toEqual(['url("a b.png")', '0'])
    expect(splitWords('0')).toEqual(['0'])
    expect(splitWords('')).toEqual([])
  })
  it('writes inset by its four sides for one to four words, and nothing for a value that is not an inset', () => {
    const sides = (v: string) => insetLonghands(v).map((d) => `${d.prop}:${d.value}`).join(';')
    expect(sides('0')).toBe('top:0;right:0;bottom:0;left:0')
    expect(sides('1px 2px')).toBe('top:1px;right:2px;bottom:1px;left:2px')
    expect(sides('auto 12px calc(12px + env(safe-area-inset-bottom))')).toBe(
      'top:auto;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));left:12px',
    )
    expect(sides('1px 2px 3px 4px')).toBe('top:1px;right:2px;bottom:3px;left:4px')
    expect(sides('calc(1px + (2px * 3)) auto auto calc(var(--x) - env(a))')).toBe(
      'top:calc(1px + (2px * 3));right:auto;bottom:auto;left:calc(var(--x) - env(a))',
    )
    expect(insetLonghands('1px 2px 3px 4px 5px')).toEqual([])
    expect(insetLonghands('')).toEqual([])
  })
  it('an inset with nested brackets leaves every bracket closed, and the rules after it whole', () => {
    const css = '.a{inset:auto 12px calc(12px + env(safe-area-inset-bottom))}.b{color:red}@media (width>=1px){.c{inset:max(0px,env(a)) 0 0}}.d{top:0}'
    const out = css74(css)
    expect(out).toBe(
      '.a{top:auto;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));left:12px;inset:auto 12px calc(12px + env(safe-area-inset-bottom))}' +
        '.b{color:red}@media (width>=1px){.c{top:0px;right:0;bottom:0;left:0;inset:max(0px,env(a)) 0 0}}.d{top:0}',
    )
    // the same rules come back out, with no bracket left open in any declaration
    const rules = (nodes: ReturnType<typeof parse>): string[] => nodes.flatMap((n) => (n.kind === 'rule' ? [n.prelude] : n.kind === 'group' ? rules(n.children) : []))
    expect(rules(parse(out))).toEqual(rules(parse(css)))
    for (const decl of out.split(/[;{}]/)) expect((decl.match(/\(/g) ?? []).length, decl).toBe((decl.match(/\)/g) ?? []).length)
    expect(css74('.a{inset:0!important}')).toBe('.a{top:0!important;right:0!important;bottom:0!important;left:0!important;inset:0!important}')
  })
  it('every style sheet of the app comes through the lowering with all its rules, and no declaration left open', () => {
    const files: string[] = []
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (e.isDirectory()) walk(path.join(d, e.name))
        else if (e.name.endsWith('.css')) files.push(path.join(d, e.name))
      }
    }
    walk(path.join(WEB, 'src'))
    expect(files.length).toBeGreaterThan(10)
    const rules = (nodes: ReturnType<typeof parse>): string[] =>
      nodes.flatMap((n) => (n.kind === 'rule' ? [n.prelude.trim()] : n.kind === 'group' && n.prelude !== GATE ? rules(n.children) : []))
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
      const out = css74(src)
      expect(rules(parse(out)), f).toEqual(rules(parse(src)))
      for (const n of parse(out).flatMap(function flat(x): ReturnType<typeof parse> { return x.kind === 'group' ? x.children.flatMap(flat) : [x] })) {
        if (n.kind !== 'rule') continue
        for (const decl of n.body.split(';')) {
          const v = decl.replace(/"[^"]*"|'[^']*'/g, '')
          expect((v.match(/\(/g) ?? []).length, `${path.relative(WEB, f)}: «${decl.trim().slice(0, 80)}»`).toBe((v.match(/\)/g) ?? []).length)
        }
      }
    }
  })
})

describe('webview74-polyfills.js', () => {
  // The units the app formats (src/v2/daily/format.ts, src/native/offline-data.ts, src/quran/downloads.ts).
  const CASES: [string, Intl.NumberFormatOptions][] = [
    ['meter', { unitDisplay: 'short' }],
    ['kilometer', { unitDisplay: 'short', maximumFractionDigits: 1 }],
    ['megabyte', { unitDisplay: 'short', maximumFractionDigits: 1 }],
    ['gigabyte', { unitDisplay: 'short', maximumFractionDigits: 0 }],
    ['megabyte', { unitDisplay: 'long', minimumFractionDigits: 1, maximumFractionDigits: 1 }],
    ['megabyte', { unitDisplay: 'short', minimumFractionDigits: 1, maximumFractionDigits: 1 }],
  ]
  const LANGS = ['ar-u-nu-arab', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']
  const NUMBERS = [0, 1, 2, 3, 7, 11, 20, 100, 101, 250, 0.4, 1.5, 12.3, 1234.5]

  /** The polyfill run as Chrome 74 would: its own NumberFormat, which throws for style 'unit'. */
  function chrome74() {
    const Real = Intl.NumberFormat
    const Old = function NumberFormat(locales?: string | string[], options?: Intl.NumberFormatOptions) {
      if (options?.style === 'unit') throw new RangeError('Value unit out of range for Intl.NumberFormat options property style')
      return new Real(locales, options)
    } as unknown as typeof Intl.NumberFormat
    const sandbox = { Intl: { ...Intl, NumberFormat: Old, PluralRules: Intl.PluralRules }, setTimeout }
    vm.runInNewContext(POLYFILLS, sandbox)
    return sandbox.Intl.NumberFormat
  }

  it('writes every unit the app uses as a current Chrome does (Node ICU), in the ten languages', () => {
    const NF = chrome74()
    expect(NF).not.toBe(Intl.NumberFormat)
    for (const lang of LANGS) {
      for (const [unit, o] of CASES) {
        if (o.unitDisplay === 'long' && !/^(ar|ur|bn|hi)\b/.test(lang)) continue
        const opts = { ...o, style: 'unit' as const, unit }
        for (const n of NUMBERS) expect(new NF(lang, opts).format(n), `${lang} ${unit} ${o.unitDisplay} ${n}`).toBe(new Intl.NumberFormat(lang, opts).format(n))
      }
    }
  })
  it('leaves other numbers to the web view, and a web view with units as it is', () => {
    const NF = chrome74()
    expect(new NF('ar-u-nu-arab', { maximumFractionDigits: 1 }).format(12.34)).toBe(new Intl.NumberFormat('ar-u-nu-arab', { maximumFractionDigits: 1 }).format(12.34))
    expect(() => new NF('en', { style: 'unit', unit: 'liter' }).format(1)).toThrow(/unit liter short is not available/)
    const sandbox = { Intl: { ...Intl, NumberFormat: Intl.NumberFormat, PluralRules: Intl.PluralRules }, setTimeout }
    vm.runInNewContext(POLYFILLS, sandbox)
    expect(sandbox.Intl.NumberFormat).toBe(Intl.NumberFormat)
  })
  it('AbortSignal.timeout and replaceChildren only where missing, plain ES2019 (no ?. or ??)', () => {
    const signal = { timeout: undefined as unknown }
    class Controller {
      signal = { aborted: false }
      abort() {
        this.signal.aborted = true
      }
    }
    const sandbox = { Intl, AbortSignal: signal, AbortController: Controller, setTimeout: (f: () => void) => f() }
    vm.runInNewContext(POLYFILLS, sandbox)
    expect(typeof signal.timeout).toBe('function')
    expect((signal.timeout as (ms: number) => { aborted: boolean })(10).aborted).toBe(true)
    expect(POLYFILLS).not.toMatch(/\?\.|\?\?|=>/)
  })
})
