// The visual polish, batch 1 (relay/w1/topics/design-audit-1.md G1; Talal 12 Dec 18:43), behind VITE_POLISH_G1=on: the
// acceptance column where a reading of the code can check it. The browser checks are in web/e2e/polish-g1.spec.ts.
//   1 the bar: the room under the page is the bar + 22 + 24; a fade of the page's ground before the bar;
//   2 no underline under the named controls (.text-link, the dhikr's source line); every other underline kept;
//   3 the days of a reminder: seven equal columns, the chosen one filled in lapis;
//   4 a city place whose coordinates drifted from its row finds the row (its Arabic name), only with the switch;
//   5 no green outside the hadith's grade (every other rule that paints with it has its lapis override);
//   6 one header row on the tools: 4 + 44 + 4 = 52 px over the status bar, the gold line inside it;
//   7 the sheet's band begins after the rounded corners;
// and the switch: off unless the build says «on», every reader of it a constant branch, nothing of it in the first sheet.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CityRow, Place } from '../../web/src/daily/location'
import { nearRow } from '../../web/src/v2/daily/place'
import { POLISH_G1, polishOn } from '../../web/src/v2/polish/flag'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const CSS = read('web/src/v2/polish/polish-g1.css')
const P = "html[data-polish='g1']"

/** Every CSS file of the app (not the polish's own). */
function cssFiles(dir = path.join(ROOT, 'web/src')): string[] {
  const out: string[] = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...cssFiles(f))
    else if (e.name.endsWith('.css') && !f.includes(`${path.sep}polish${path.sep}`)) out.push(f)
  }
  return out
}
/** The rules of a style sheet, comments out, at any depth of @media/@supports: [selector list, declarations]. */
function rules(css: string): [string, string][] {
  const s = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: [string, string][] = []
  const walk = (from: number, to: number) => {
    let i = from
    while (i < to) {
      const open = s.indexOf('{', i)
      if (open < 0 || open >= to) return
      const head = s.slice(i, open).trim()
      let depth = 1
      let j = open + 1
      for (; j < to && depth; j++) depth += s[j] === '{' ? 1 : s[j] === '}' ? -1 : 0
      if (head.startsWith('@')) walk(open + 1, j - 1)
      else out.push([head.slice(head.lastIndexOf(';') + 1).trim(), s.slice(open + 1, j - 1)])
      i = j
    }
  }
  walk(0, s.length)
  return out
}
/** A selector list's selectors, split at the commas outside parentheses (:is(a, b) stays whole). */
function sels(list: string): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of list) {
    if (ch === ',' && depth === 0) {
      out.push(cur)
      cur = ''
      continue
    }
    depth += ch === '(' ? 1 : ch === ')' ? -1 : 0
    cur += ch
  }
  out.push(cur)
  return out.map((x) => x.trim().replace(/\s+/g, ' '))
}

describe('the switch', () => {
  it('is off unless the build sets VITE_POLISH_G1=on (and off in the unit tests)', () => {
    expect(polishOn(undefined)).toBe(false)
    expect(polishOn('1')).toBe(false)
    expect(polishOn('true')).toBe(false)
    expect(polishOn('on')).toBe(true)
    expect(POLISH_G1).toBe(false)
  })
  it('every place reads the build’s value where it is written (folded there), so a build without it is the same build', () => {
    const E = "import\\.meta\\.env\\.VITE_POLISH_G1 === 'on'"
    const app = read('web/src/App.tsx')
    expect(app).toMatch(new RegExp(`if \\(${E}\\) void import\\('\\./v2/polish/start'\\)`))
    expect(app).toMatch(new RegExp(`const PolishHeadProvider = ${E} \\? lazy\\(\\(\\) => import\\('\\./v2/polish/head'\\)`))
    // (the premium screens' own flags, B9's premiumWords and B10's premiumAdhkar, VITE_POLISH_EMPTY, may stand between)
    expect(app).toMatch(new RegExp(`!inToday && !inLang && !inStarter && (?:!premium\\w+ && )*!\\(${E} && view === 'chat' && route\\.view === 'tools'\\) && \\(`))
    expect(app).toMatch(new RegExp(`\\{${E} && PolishHeadProvider \\? \\(\\s*<PolishHeadProvider value=\\{mhHeader\\}>`))
    const tools = read('web/src/v2/daily/ToolParts.tsx')
    expect(tools).toMatch(new RegExp(`const PolishHead = ${E} \\? lazy\\(\\(\\) => import\\('\\.\\./polish/head'\\)`))
    expect(tools).toMatch(new RegExp(`if \\(${E} && PolishHead\\)`))
    // nothing of the app imports the polish's modules statically (a static import keeps them in the off build)
    const statics = (f: string) => [...read(f).matchAll(/^import [^\n]*from '([^']*polish[^']*)'/gm)].map((m) => m[1])
    for (const f of ['web/src/App.tsx', 'web/src/v2/daily/ToolParts.tsx', 'web/src/v2/daily/place.tsx']) expect(statics(f), f).toEqual([])
    expect(read('web/src/v2/polish/head.tsx')).toMatch(/\/\* @__PURE__ \*\/ createContext/)
    // the style sheet comes only through start.ts (a chunk of its own), never in the first screen's sheet
    for (const f of cssFiles()) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/polish-g1/)
    expect(read('web/src/v2/polish/start.ts')).toMatch(/import '\.\/polish-g1\.css'/)
  })
  it('every rule of the style sheet is under the switch', () => {
    for (const [list] of rules(CSS)) for (const sel of sels(list)) expect(sel.startsWith(P), sel).toBe(true)
  })
  it('no new font, no new library: only the app’s own families, images and the lapis of tokens.css', () => {
    expect(CSS.replace(/url\("data:[^"]*"\)/g, '')).not.toMatch(/@font-face|@import|https?:\/\//)
    for (const m of CSS.matchAll(/font-family:\s*([^;]+);/g)) expect(['var(--font-ui)', 'var(--font-text)']).toContain(m[1].trim())
    for (const m of CSS.matchAll(/url\('([^']+)'\)/g)) expect(fs.existsSync(path.join(ROOT, 'web/public', m[1])), m[1]).toBe(true)
  })
})

describe('1 · the bar covers no text', () => {
  it('the room under each page is the bar, its 22 px over the edge, and 24 px', () => {
    const r = rules(CSS).find(([s]) => s.includes('.has-v2-nav .scroll'))!
    expect(r[1]).toMatch(/padding-bottom: calc\(var\(--v2-nav-h, 60px\) \+ 22px \+ 24px\)/)
    // the bar floats 22 px over the edge (v2-shell.css), which this counts
    expect(read('web/src/styles/v2-shell.css')).toMatch(/bottom: calc\(22px \+ env\(safe-area-inset-bottom\)\)/)
    // and a page that goes down to the phone's own edge there (a foot under the column's) has the home indicator's room with it
    const shell = read('web/src/styles/v2-shell.css').replace(/\/\*[\s\S]*?\*\//g, '')
    const down = [...shell.matchAll(/([^{}]+)\{[^}]*margin-bottom: calc\(-1 \* env\(safe-area-inset-bottom\)\);[^}]*\}/g)].flatMap(([, s]) => s.split(',').map((x) => x.trim()))
    expect(down).toEqual(['.has-v2-nav .scroll.reader:not(.is-reading)', '.has-v2-nav .tool.scroll', '.has-v2-nav main.page'])
    for (const s of down) {
      const last = rules(CSS).filter(([x]) => x.split(',').some((y) => y.trim() === `${P} ${s}`)).pop()
      expect(last?.[1], s).toMatch(/padding-bottom: calc\(var\(--v2-nav-h, 60px\) \+ 22px \+ 24px \+ env\(safe-area-inset-bottom\)\)/)
    }
  })
  it('the fade: fixed under the bar (z 19 < the bar’s 20), opaque 16 px over the bar (44 on the home, as it was), gone with the bar', () => {
    const fade = rules(CSS).find(([s]) => s === `${P} .polish-fade`)![1]
    expect(fade).toMatch(/position: fixed/)
    expect(fade).toMatch(/z-index: 19/)
    expect(fade).toMatch(/pointer-events: none/)
    // 16, not 44, on every page but the home: names at rest over the bar were washed out (the council of 24 Dec 2026, second
    // list, item 10); the home's own look is locked
    expect(fade).toMatch(/height: calc\(var\(--pg1-bar, 60px\) \+ 22px \+ 16px/)
    expect(fade).toMatch(/linear-gradient\(to bottom, rgba\(246, 244, 239, 0\), var\(--bg\) 16px\)/)
    const home = rules(CSS).find(([s]) => s === `${P} .polish-fade.at-home`)![1]
    expect(home).toMatch(/height: calc\(var\(--pg1-bar, 60px\) \+ 22px \+ var\(--pg1-over, 44px\)/)
    expect(home).toMatch(/linear-gradient\(to bottom, rgba\(246, 244, 239, 0\), var\(--bg\) var\(--pg1-over, 44px\)\)/)
    expect(read('web/src/v2/polish/start.ts')).toContain("fade.classList.toggle('at-home', !!document.querySelector('.v2-home, .mh-page'))")
    expect(fade).toMatch(/transition: opacity 200ms/)
    expect(read('web/src/styles/v2-shell.css')).toMatch(/\.column > \.v2-nav \{\s*position: fixed;\s*z-index: 20;/)
    expect(CSS).toMatch(/\.polish-fade\.is-hidden \{\s*opacity: 0;/)
    // the element follows the bar: its height, and hidden with it or without it (start.ts)
    const start = read('web/src/v2/polish/start.ts')
    // 44 everywhere, but on the home's own days with its lines set over the bar and nothing scrolled (24 December 2026: the next
    // prayer's line, 8 px from the bar, was washed out)
    expect(start).toContain("home?.querySelector('.mh-page[data-line], .mh-page[data-occ]') ? Math.min(OVER, REST + Math.max(0, home.scrollTop)) : OVER")
    expect(start).toMatch(/const OVER = 44\nconst REST = 4\n/)
    expect(start).toMatch(/fade\.classList\.toggle\('is-hidden', !n \|\| n\.classList\.contains\('is-hidden'\)\)/)
    expect(start).toMatch(/fade\.style\.setProperty\('--pg1-bar', `\$\{n\.offsetHeight\}px`\)/)
    // on the home's paper the same paper (no :has, which iOS 15 has not: stylelint's browser list)
    expect(start).toMatch(/fade\.classList\.toggle\('on-paper', !!document\.querySelector\('\.mh-page\.is-paper'\)\)/)
    expect(CSS).not.toMatch(/:has\(/)
    // over it only the bar; the welcome (1000), the journey (60) and the sheets (the top layer) above it
    expect(read('web/src/v2/welcome/welcome.css')).toMatch(/z-index: 1000/)
    expect(read('web/src/v2/journey/journey.css')).toMatch(/z-index: 60/)
  })
})

describe('2 · no underline in the app’s UI', () => {
  it('only the named controls lose their line (no global rule, no !important); every other underline is left alone', () => {
    const all = rules(CSS).filter(([, d]) => /text-decoration/.test(d))
    expect(all.map(([s]) => s)).toEqual([`${P} :is(.text-link, .dhikr-virtue .src a, .adhkar-times .src a, .dhikr-hisn .src a, .dhikr-wording a)`])
    expect(all[0][1]).toMatch(/text-decoration-line: none;/)
    expect(CSS).not.toMatch(/body \*|text-decoration[^;]*!important/)
    // the controls drew their line in the base sheets, which the scoped rule outranks (one more attribute)
    expect(read('web/src/styles/app.css')).toMatch(/\.text-link \{[^}]*text-decoration: underline;/)
    expect(read('web/src/v2/daily/tools.css')).toMatch(/\.dhikr-wording a \{[^}]*text-decoration: underline;/)
    // a reference elsewhere keeps its line: none of these is touched
    for (const [f, sel] of [['web/src/v2/riyad/riyad.css', '.ry-credit'], ['web/src/v2/daily/names/name-day.css', '.nd-cite'], ['web/src/v2/home/yourday/yourday.css', '.yd-credit'], ['web/src/v2/home/wcard/wcard.css', '.wc-link']] as const) {
      expect(read(f), f).toMatch(/text-decoration: underline/)
      expect(CSS).not.toContain(sel)
    }
  })
  it('«استمع», «جرّب الأذان الآن» and the dhikr’s source line: lapis, an icon placed on the frame (never in the words’ flow)', () => {
    for (const s of ['.sound-listen::before', '.adhan-hear > .text-link:first-child::before', '.dhikr-wording a)::after']) expect(CSS).toContain(s)
    for (const [list, d] of rules(CSS).filter(([s]) => /::(before|after)/.test(s))) {
      if (!/content: ''/.test(d)) continue
      expect(d, list).toMatch(/position: absolute/)
      expect(d, list).toMatch(/top: 50%/)
    }
  })
})

describe('3 · the days of a reminder', () => {
  it('seven equal columns in one row; the chosen in lapis with its ink, the others a gold thread', () => {
    const row = rules(CSS).find(([s]) => s === `${P} .gr-days`)![1]
    expect(row).toMatch(/grid-template-columns: repeat\(7, minmax\(0, 1fr\)\)/)
    const chip = rules(CSS).find(([s]) => s === `${P} .gr-days .dt-chip`)![1]
    expect(chip).toMatch(/min-width: 0/)
    expect(chip).toMatch(/white-space: nowrap/)
    expect(chip).toMatch(/border: 1px solid var\(--gold\)/)
    const on = rules(CSS).find(([s]) => s === `${P} .gr-days .dt-chip[aria-pressed='true']`)![1]
    expect(on).toMatch(/background: var\(--primary\)/)
    expect(on).toMatch(/color: var\(--on-primary\)/)
    expect(chip).toMatch(/border-radius: 12px/)
    expect(chip).toMatch(/font-size: var\(--pg1-day-fs, 0\.90625rem\)/)
  })
  it('one size for the seven, fitted to the row with 2 px of air, never under 11 px (two rows of four instead)', () => {
    const start = read('web/src/v2/polish/start.ts')
    expect(start).toMatch(/const DAY_MAX = 14\.5/)
    expect(start).toMatch(/const DAY_MIN = 11/)
    expect(start).toMatch(/const room = \(row\.clientWidth - 6 \* gap\) \/ 7 - 2 - 4/)
    expect(start).toMatch(/row\.classList\.toggle\('pg1-two-rows', two\)/)
    expect(CSS).toMatch(/\.gr-days\.pg1-two-rows \{\s*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/)
  })
  it('Arabic: the short names without the article, as WebKit writes them, and only with the switch', () => {
    const src = read('web/src/v2/daily/GoalReminderSheet.tsx')
    expect(src).toMatch(/\{import\.meta\.env\.VITE_POLISH_G1 === 'on' \? dayChip\(d, lang\) : weekdayName\(d, lang\)\}/)
    const strip = (n: string) => n.replace(/^ال(?=\S\S)/, '')
    expect(['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'].map(strip)).toEqual(['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'])
    expect(['أحد', 'جمعة', 'سبت'].map(strip)).toEqual(['أحد', 'جمعة', 'سبت'])
  })
})

describe('4 · the place’s name in the interface’s language', () => {
  // the list's row for Taif (public/geo/cities.json) and the e2e fixture that showed «Taif» (prayer-now-0072-add271.spec.ts)
  const rows: CityRow[] = [
    ['Ta’if', 'الطائف', 21.27, 40.416, 'SA', 'Asia/Riyadh', 0],
    ['Mecca', 'مكة المكرمة', 21.427, 39.826, 'SA', 'Asia/Riyadh', 0],
  ]
  const taif: Place = { lat: 21.2703, lng: 40.4158, timeZone: 'Asia/Riyadh', name: 'Taif', source: 'city', country: 'SA' }
  it('a city saved with more decimals than its row finds the row (0.04 km away), so its Arabic name', () => {
    expect(nearRow(rows, taif)?.[1]).toBe('الطائف')
  })
  it('not another country’s row, nor one farther than 2 km', () => {
    expect(nearRow(rows, { ...taif, country: 'EG' })).toBeNull()
    expect(nearRow(rows, { ...taif, lat: 21.3 })).toBeNull()
  })
  it('the source has the names: Arabic in the list, Urdu in GeoNames’ file', () => {
    const c = JSON.parse(read('web/public/geo/cities.json')) as { rows: [string, string | 0, number, number][] }
    const i = c.rows.findIndex((r) => r[0] === 'Ta’if')
    expect(c.rows[i][1]).toBe('الطائف')
    expect((JSON.parse(read('web/public/geo/names/ur.json')) as { names: Record<string, string> }).names[i]).toBe('طائف')
  })
  it('used only with the switch: the lookup and the first paint (no Latin name flashed in Arabic or Urdu)', () => {
    const src = read('web/src/v2/daily/place.tsx')
    expect(src).toMatch(/if \(import\.meta\.env\.VITE_POLISH_G1 === 'on'\) \{\s*const rows = [^\n]*\n\s*const near = rowOf\(rows, place\) \?\? nearRow\(rows, place\)/)
    expect(src).toMatch(/if \(import\.meta\.env\.VITE_POLISH_G1 === 'on' && place\.source === 'city' && place\.nameLang !== lang && latinIn\(lang, place\.name\)\) return null/)
  })
})

describe('5 · green is the grade’s alone', () => {
  const GREEN = /var\(--green\b|var\(--tint-green\)|#2f6b57|47, ?107, ?87/i
  // where the green stays, and why
  const KEEP: [RegExp, string][] = [
    [/^\.tint-green$|\.tile-glow/, 'the home’s former look, locked (CLAUDE.md §8)'],
    [/grade|\.tool-badge(-tr)?\b|\.hasan/, 'the hadith’s grade'],
    [/^\.lp-|lang\.css/, 'the language list’s «كامل», locked with the welcome (decision 143 of 1.3)'],
    [/^:root|^#lsn-|\.fx\b|^\.fx/, 'a token’s definition, or the lessons’ and the reading mode’s own grade palette'],
  ]
  it('every other rule that paints with green has its lapis override under the switch', () => {
    const overridden = new Set(rules(CSS).flatMap(([s]) => sels(s)).map((s) => s.slice(P.length).trim()))
    const missing: string[] = []
    let painted = 0
    for (const f of cssFiles()) {
      const rel = path.relative(ROOT, f)
      for (const [list, decls] of rules(fs.readFileSync(f, 'utf8'))) {
        const lines = decls.split(';').filter((d) => GREEN.test(d) && !/^\s*--/.test(d))
        if (!lines.length) continue
        for (const sel of sels(list)) {
          if (KEEP.some(([re]) => re.test(sel) || re.test(rel))) continue
          painted++
          if (!overridden.has(sel)) missing.push(`${rel}: ${sel}`)
        }
      }
    }
    expect(missing).toEqual([])
    // the sweep saw them: the progress bar, the done marks, the trust badges, the right answer…
    expect(painted).toBeGreaterThanOrEqual(15)
  })
})

describe('6 · one header row on the daily tools', () => {
  it('4 px, the 44 px buttons and 4 px: 52 px over the status bar, the gold line inside', () => {
    const h = rules(CSS).find(([s]) => s === `${P} .column > .polish-head`)![1]
    expect(h).toMatch(/padding: calc\(4px \+ env\(safe-area-inset-top\)\) 12px 4px 12px/)
    expect(h).toMatch(/min-height: calc\(52px \+ env\(safe-area-inset-top\)\)/)
    expect(h).toMatch(/box-shadow: inset 0 -1px 0 var\(--bar-line\)/)
    expect(h).not.toMatch(/border-bottom/)
    const shell = read('web/src/styles/v2-shell.css')
    expect(shell).toMatch(/\.v2-icon-btn \{\s*width: 44px;\s*height: 44px;/)
    expect(shell).toMatch(/\.v2-lang-pill \{[^}]*min-height: 44px;/)
  })
  it('the row holds the back button, the title, the language and the settings (the app’s own handlers)', () => {
    const head = read('web/src/v2/polish/head.tsx')
    for (const s of ['className="v2-icon-btn ph-back"', 'className="ph-title"', 'onClick={head.onLang}', 'onClick={head.onSettings}', 'aria-haspopup="dialog"', 'aria-label={head.langAria}', 'className="ph-lang-label"']) expect(head).toContain(s)
  })
  it('one line always: the title never wraps; the language shows its globe alone when the title needs the room', () => {
    const title = rules(CSS).find(([s]) => s === `${P} .polish-head .ph-title`)![1]
    expect(title).toMatch(/white-space: nowrap/)
    expect(title).toMatch(/text-overflow: ellipsis/)
    expect(CSS).toMatch(/\.polish-head\.ph-tight \.ph-lang-label \{\s*display: none;/)
    expect(CSS).toMatch(/\.polish-head\.ph-tight \.v2-lang-pill \{\s*width: 44px;/)
    const start = read('web/src/v2/polish/start.ts')
    expect(start).toMatch(/head\.classList\.toggle\('ph-tight', title\.scrollWidth > room \+ 0\.5\)/)
  })
})

describe('7 · the sheet’s band clear of its corners', () => {
  it('it begins after the 28 px curve and 4 px more, its ends melting', () => {
    const b = rules(CSS).find(([s]) => s === `${P} dialog.sheet > .tashjir`)![1]
    expect(b).toMatch(/width: calc\(100% - 64px\)/)
    expect(b).toMatch(/margin: 2px auto 0/)
    expect(b).toMatch(/mask-image: linear-gradient\(to right, transparent, #000 18px/)
    expect(read('web/src/styles/app.css')).toMatch(/border-radius: 28px 28px 0 0;/)
  })
})

describe('motion and words', () => {
  it('no motion over 200 ms (CLAUDE.md §11)', () => {
    for (const m of CSS.matchAll(/(\d+)ms/g)) expect(Number(m[1])).toBeLessThanOrEqual(200)
  })
  it('no new interface string: nothing to translate in the 32 (CLAUDE.md §4)', () => {
    for (const f of ['web/src/v2/polish/head.tsx', 'web/src/v2/polish/start.ts']) {
      const code = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
      expect(code, f).not.toMatch(/[\u0600-\u06ff]/)
      // no words written between tags: every label is the app's (t.back, the header's own aria and label)
      expect(code, f).not.toMatch(/>\s*[A-Za-z][^<{}]*</)
    }
  })
})
