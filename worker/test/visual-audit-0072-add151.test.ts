// The visual and functional audit before 1.2 (add-on 0072-add151; report in relay/w1/0072-review-queue/visual-audit):
//  - a round icon button centres its icon with flex: Android 10's WebView 74 draws a <button> that is a grid with its
//    svg at the start side (the settings button, 12 px off in its 44 px circle on im29);
//  - the pages under the floating bar keep room for the bar's measured height at their end;
//  - a download's size is in the interface's digits («٩٠ م.ب», not «90 م.ب» beside «آياتها ٢٨٦»);
//  - `npm run lint:css` (stylelint) fails on a CSS feature WebView 74 or Safari 15 cannot read, and every fallback the
//    sources keep for them stays in the minified CSS (vite.config.ts cssTarget).
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { formatBytes } from '../../web/src/quran/downloads'

const ROOT = path.resolve(import.meta.dirname, '../..')
const WEB = path.join(ROOT, 'web')
const read = (p: string) => fs.readFileSync(path.join(WEB, p), 'utf8')
const rule = (css: string, sel: string) => {
  const at = css.indexOf(`\n${sel} {`)
  expect(at, sel).toBeGreaterThanOrEqual(0)
  return css.slice(at, css.indexOf('}', at))
}

describe('round icon buttons: flex, never a grid around an svg (WebView 74)', () => {
  const cases: [string, string][] = [
    ['src/styles/v2-shell.css', '.v2-icon-btn'],
    ['src/v2/reading/reading.css', '.rd-icon-btn'],
    ['src/v2/reading/reading.css', '.rd-play'],
    ['src/v2/reading/reading.css', '.rd-star'],
    ['src/v2/reading/player.css', '.np-step,\n.np-main'],
    ['src/v2/daily/today.css', '.dt-bell'],
    ['src/v2/daily/today.css', '.dt-adhan'],
    ['src/v2/answer/answer.css', '.v2-act'],
    ['src/v2/home/sky/sky-top.css', '.sky-card-close'],
    ['src/v2/daily/shortcuts/shortcuts.css', '.sc-handle,\n.sc-move'],
    ['src/v2/lang/lang.css', '.lp-clear'],
  ]
  for (const [file, sel] of cases)
    it(`${sel.replace('\n', ' ')} (${file})`, () => {
      const r = rule(read(file), sel)
      expect(r).toMatch(/display: flex;\s+align-items: center;\s+justify-content: center;/)
      expect(r).not.toMatch(/display: (inline-)?grid/)
    })
})

describe('no <button> of the app is a grid (WebView 74 lays its parts as blocks, an icon at its start)', () => {
  const files = (dir: string, end: RegExp): string[] =>
    fs.readdirSync(path.join(WEB, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`, end) : end.test(e.name) ? [`${dir}/${e.name}`] : []))
  // the classes a rule draws as a grid, each with its files, by the last part of the rule's selector
  const grids = new Map<string, string[]>()
  const bare: string[] = []
  for (const f of files('src', /\.css$/))
    for (const [, sels, body] of read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/display:\s*(inline-)?grid/.test(body)) continue
      for (const sel of sels.split(',')) {
        const last = sel.trim().split(/[\s>+~]+/).at(-1)!
        // (the repeat sheet's «−» and «+» are one character each: a button centres its text by itself)
        if (/^button(\W|$)/.test(last) && sel.trim() !== '.rd-stepper button') bare.push(`${f} ${sel.trim()}`)
        for (const [, c] of last.matchAll(/\.([\w-]+)/g)) grids.set(c, [...(grids.get(c) ?? []), f])
      }
    }
  // the classes written on a <button>, whole tags read with their braces
  const buttons = files('src', /\.tsx$/).flatMap((f) => {
    const s = read(f)
    return [...s.matchAll(/<button\b/g)].flatMap((m) => {
      let i = m.index + 7
      for (let depth = 0; i < s.length && !(s[i] === '>' && depth === 0); i++) depth += s[i] === '{' ? 1 : s[i] === '}' ? -1 : 0
      const cls = /className=(\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*")/.exec(s.slice(m.index, i))?.[1] ?? ''
      return [...new Set(cls.match(/[A-Za-z][\w-]+/g) ?? [])].map((c) => ({ c, f }))
    })
  })
  // `is-…` names a state: its grid is another element's. The welcome's language button (a locked first screen) holds one box as
  // wide as itself. The Mushaf's tools: the icon's own box is a grid across the button, its word a line under it.
  const allowed = new Set(['is-on', 'is-done', 'wl-lang', 'mr-tool'])
  it('in the app as it ships and in the premium pages', () => {
    expect(buttons.length).toBeGreaterThan(300)
    expect(bare.join('\n')).toBe('')
    const bad = buttons.filter(({ c, f }) => grids.has(c) && !allowed.has(c) && !f.startsWith('src/theme/') && grids.get(c)!.some((g) => !g.startsWith('src/theme/')))
    expect(bad.map(({ c, f }) => `${f} .${c}`).join('\n')).toBe('')
  })
})

describe('room under each page for the floating bar', () => {
  it('the bar measures itself into --v2-nav-h, and the page keeps that, its 22 px float and 22 px more', () => {
    const app = read('src/App.tsx')
    expect(app).toContain("shell.style.setProperty('--v2-nav-h', `${h}px`)")
    // (its class takes is-hidden while a page is read downwards, add-on 0072-add152 §2)
    expect(app).toContain("<nav className={`v2-nav${barHidden ? ' is-hidden' : ''}`} aria-label={t.navLabel} ref={navRef}>")
    const css = read('src/styles/v2-shell.css')
    expect(rule(css, '.has-v2-nav .scroll')).toContain('padding-bottom: calc(var(--v2-nav-h, 60px) + 44px);')
  })
  it('without backdrop-filter (WebView 74) the glass is nearly opaque, so the page does not show through the bar', () => {
    expect(read('src/styles/tokens.css')).toMatch(
      /@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\) \{\s+:root \{\s+--glass: rgba\(255, 255, 255, 0\.97\);/,
    )
  })
})

describe('a download size in the interface language’s digits', () => {
  it('Arabic takes Eastern Arabic digits, whether given the language or its number locale', () => {
    expect(formatBytes(90e6, 'ar')).toMatch(/^٩٠/)
    expect(formatBytes(90e6, 'ar-u-nu-arab')).toMatch(/^٩٠/)
    expect(formatBytes(1.2e9, 'ar')).toMatch(/^١٫٢/)
    expect(formatBytes(90e6, 'en')).toBe('90 MB')
    // Urdu in its own digits since add-on 0072-add152 §1 (Talal: arabext)
    expect(formatBytes(90e6, 'ur')).toMatch(/^۹۰/)
  })
  it('the downloads page passes the language through the same rule for its percentages', () => {
    expect(read('src/v2/reading/Downloads.tsx')).toContain("new Intl.NumberFormat(numberLocale(lang), { style: 'percent'")
  })
})

describe('CSS for WebView 74 and Safari 15: the lint, its rule, and the fallbacks kept by the build', () => {
  const pkg = JSON.parse(read('package.json'))
  it('npm run lint:css runs stylelint with the browser-support rule at chrome >= 74, ios_saf >= 15, both pinned', () => {
    expect(pkg.scripts['lint:css']).toBe('stylelint "src/**/*.css"')
    expect(pkg.devDependencies.stylelint).toMatch(/^\d+\.\d+\.\d+$/)
    expect(pkg.devDependencies['stylelint-no-unsupported-browser-features']).toMatch(/^\d+\.\d+\.\d+$/)
    const cfg = read('stylelint.config.mjs')
    expect(cfg).toContain("browsers: ['chrome >= 74', 'ios_saf >= 15']")
    expect(cfg).toContain("'muslim/fallback-first': true")
    const reg = fs.readFileSync(path.join(ROOT, 'docs/COMPONENTS.csv'), 'utf8')
    expect(reg).toContain('tool,stylelint 17.16.0,')
    expect(reg).toContain('tool,stylelint-no-unsupported-browser-features 8.1.2')
  })
  it('the web and iPhone builds minify the CSS for Safari 15, so lightningcss keeps the fallback lines', () => {
    expect(read('vite.config.ts')).toContain("...(androidLegacy ? {} : { cssTarget: ['chrome107', 'edge107', 'firefox104', 'safari15', 'ios15'] }),")
  })
  // The lint itself, where web/ has its dev dependencies (npm ci in web/).
  const req = createRequire(path.join(WEB, 'package.json'))
  let stylelint: { lint: (o: object) => Promise<{ results: { source: string; warnings: { text: string; line: number }[] }[] }> } | null = null
  try {
    req.resolve('stylelint')
    stylelint = req('stylelint')
  } catch {
    stylelint = null
  }
  it.skipIf(!stylelint)('the app’s CSS passes it, and a feature without its fallback fails it', async () => {
    const lint = (o: object) => stylelint!.lint({ configFile: path.join(WEB, 'stylelint.config.mjs'), cwd: WEB, ...o })
    const all = await lint({ files: 'src/**/*.css' })
    const errs = all.results.flatMap((r) => r.warnings.map((w) => `${path.relative(WEB, r.source)}:${w.line} ${w.text}`))
    expect(errs).toEqual([])
    const bad = await lint({ code: '.a{height:100dvh}.b{background:color-mix(in srgb,var(--gold) 9%,transparent)}.c:has(.d){color:red}', codeFilename: path.join(WEB, 'src/x.css') })
    expect(bad.results[0].warnings.map((w) => w.text.split(' (')[0].slice(0, 40))).toHaveLength(3)
    const ok = await lint({ code: '.a{height:100vh;height:100dvh}.b{display:flex;gap:4px}', codeFilename: path.join(WEB, 'src/x.css') })
    expect(ok.results[0].warnings).toEqual([])
  })
})
