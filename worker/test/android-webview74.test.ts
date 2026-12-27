// Android 10's built-in web view, WebView 74 (add-on 0072-add122 §5): the Android build alone is lowered to Chrome 74
// (web/vite.config.ts with MUSLIM_NATIVE_PLATFORM=android), its CSS gets Chrome 74's fallbacks (web/android-css74.ts),
// and web/src/native/android/webview74-polyfills.js fills in what core-js has no polyfill for. The iPhone's build is
// left as it is.
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { css74, customPlain, GATE, gateFor, insetLonghands, LESSON74, lengthOn, parse, plainDecls, parseDecls, PHONES, plainValue, print, px360, reads74, rewriteSelector, splitWords, takenUnread, UA74 } from '../../web/android-css74'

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
  it('no `inset` in a style written on an element: Chrome 74 has no such property, and the CSS pass reads style sheets only', () => {
    const files = (fs.readdirSync(path.join(WEB, 'src'), { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx'))
    expect(files.length).toBeGreaterThan(200)
    // the reading's ground was one (App.tsx #reading-ground): no box, so by night cream letters on the paper (1.09 to 1)
    expect(files.filter((f) => /[{,]\s*inset\s*:/.test(read(`src/${f}`)))).toEqual([])
  })
  it('no selector in a script that Chrome 74 cannot read: it throws there, and in an effect it takes the page with it', () => {
    // 27 December 2026, the premium build walked on Android 10 (run 52058576338): «… is not a valid selector» on every page
    // (v2/polish/start.ts), and in «حبر» the same in the effects of the adhkar's pages and the ayah's sheet
    const files = (fs.readdirSync(path.join(WEB, 'src'), { recursive: true }) as string[]).filter((f) => /\.(tsx?|js)$/.test(f))
    const bad: string[] = []
    const guarded: string[] = []
    let asked = 0
    // asked inside a `try` whose `catch` has the answer for an engine that throws
    const inTry = (n: ts.Node): boolean => !!n.parent && !ts.isFunctionLike(n) && ((ts.isTryStatement(n.parent) && n.parent.tryBlock === n && !!n.parent.catchClause) || inTry(n.parent))
    for (const f of files) {
      const code = read(`src/${f}`)
      const src = ts.createSourceFile(f, code, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : f.endsWith('js') ? ts.ScriptKind.JS : ts.ScriptKind.TS)
      const visit = (n: ts.Node) => {
        if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
          const call = n.parent && ts.isCallExpression(n.parent) && ts.isPropertyAccessExpression(n.parent.expression) ? n.parent.expression.name.text : ''
          const direct = /^(querySelector(All)?|closest|matches)$/.test(call)
          if (direct) asked++
          // CSS.supports() is how such a selector is asked about: it answers, and never throws
          if (call === 'supports' && /^selector\(.*\)$/.test(n.text)) return
          // where the text is the selector of a call, every new pseudo-class; elsewhere (a constant, a table's key, a property, a piece of a
          // longer one) the ones no other text holds. A piece may end inside a bracket: read as far as it goes
          if (direct || /:(?:is|where|has|not|dir)\(|:(?:focus-visible|modal|autofill|popover-open|user-valid|user-invalid)(?![\w-])/.test(n.text)) {
            const reads = ts.isStringLiteralLike(n) ? reads74(n.text) : !/:(?:is|where|has|dir)\(|:(?:focus-visible|modal|autofill|popover-open|user-valid|user-invalid)(?![\w-])/.test(n.text)
            if (!reads) (inTry(n) ? guarded : bad).push(`${f}: ${n.text}`)
          }
        }
        ts.forEachChild(n, visit)
      }
      visit(src)
    }
    expect(asked).toBeGreaterThan(300)
    expect(bad).toEqual([])
    // an engine that throws draws no ring, and an open <dialog> there is taken for one over the page
    expect(guarded.sort()).toEqual(['components/Sheet.tsx: :focus-visible', 'components/Sheet.tsx: :focus-visible', 'paging/covered.ts: :modal', 'paging/swipe.js: :modal'])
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
    // a part of several compounds, after a space or at the head; not one held to a compound or a child, where it would say another thing
    expect(rewriteSelector('.a :is(svg,svg *)')).toEqual(['.a svg', '.a svg *'])
    expect(rewriteSelector(':root[data-quran-font=hafs] :is(.mushaf-text,.ayah-sheet .sacred-reader)')).toEqual([':root[data-quran-font=hafs] .mushaf-text', ':root[data-quran-font=hafs] .ayah-sheet .sacred-reader'])
    expect(rewriteSelector(':is(.b .c,.d) .x')).toEqual(['.b .c .x', '.d .x'])
    expect(rewriteSelector('.a .p[x] :is(.q,.a .r)')).toEqual(['.a .p[x] .q', '.a .p[x] .r'])
    for (const as of ['.a>:is(.b .c,.d)', '.a:is(.b .c,.d)', '.a > :is(.b .c, .d)']) expect(rewriteSelector(as), as).toEqual([as])
  })
  it('gives plain values for min(), max(), clamp(), dvh and color-mix() of two colours', () => {
    expect(plainValue('max(16px, env(safe-area-inset-top)) 16px')).toBe('16px 16px')
    expect(plainValue('min(62vw,260px)')).toBe('62vw')
    expect(plainValue('min(100vw - 104px,340px)')).toBe('calc(100vw - 104px)')
    expect(plainValue('min(.8125rem,15cqi)')).toBe('.8125rem')
    expect(plainValue('max(30px,min(10vw,46px))')).toBe('10vw')
    expect(plainValue('clamp(1rem,4vw,2rem)')).toBe('1rem')
    expect(plainValue('clamp(18px,9.3vw,40px)')).toBe('9.3vw')
    expect(plainValue('calc(100dvh - 120px)')).toBe('calc(100vh - 120px)')
    expect(plainValue('minmax(0,1fr)')).toBe('minmax(0,1fr)')
    expect(plainValue('color-mix(in srgb, var(--gold-dark) 80%, var(--text))')).toBe('var(--gold-dark)')
    expect(plainValue('1px solid color-mix(in srgb, var(--gold) 45%, transparent)')).toBe('1px solid color-mix(in srgb, var(--gold) 45%, transparent)')
  })
  it('works a size out on two phones and takes the nearest: a clamp() is not at its floor, nor a title at its share of the screen', () => {
    // as lightningcss writes a clamp() for Chrome 74
    expect(plainValue('50px max(18px,min(9.3vw,40px)) 0')).toBe('50px 9.3vw 0')
    expect(plainValue('min(1.45rem,7vw)')).toBe('1.45rem')
    expect(plainValue('max(-6px,calc(14px - env(safe-area-inset-bottom,0px)))')).toBe('calc(14px - 0px)')
    expect(plainValue('minmax(min(100%,max(8.4rem,50% - 4px)),1fr)')).toBe('minmax(calc(50% - 4px),1fr)')
    // the variables of the rule itself are read, another's are not
    expect(css74('.a{--w:calc((20.5px - 1rem)*999);width:clamp(0px,var(--w),118px)}')).toContain('{.a{width:118px;min-width:0px;max-width:var(--w)}}')
    expect(plainValue('min(3rem,var(--w))')).toBe('3rem')
    // on a wide screen, the size that is the nearest there
    expect(css74('.a{margin:0 max(18px,min(9.3vw,40px))}')).toBe(`.a{margin:0 9.3vw;margin:0 max(18px,min(9.3vw,40px))}@supports not (top:max(1px,2px)){@media (min-width:600px){.a{margin:0 40px}}}`)
  })
  it('a width of two sizes is one of them, held to the other: the sura’s name over its ayah in its frame', () => {
    const M = '@supports not (top:max(1px,2px))'
    expect(css74('.a{width:min(100%,22.2rem)}')).toBe(`.a{width:100%;width:min(100%,22.2rem)}${M}{.a{max-width:22.2rem}}`)
    expect(css74('.a{width:min(240px,72%)}')).toBe(`.a{width:240px;width:min(240px,72%)}${M}{.a{max-width:72%}}`)
    expect(css74('.a{height:max(100%,44px)}')).toBe(`.a{height:44px;height:max(100%,44px)}${M}{.a{min-height:100%}}`)
    expect(css74('.a{width:max(200px,min(50vw,300px))}')).toBe(`.a{width:200px;width:max(200px,min(50vw,300px))}${M}{.a{width:50vw;min-width:200px;max-width:300px}}`)
    // where the rule has a limit of its own, or a plain size of its own, that one stands
    expect(css74('.a{max-width:90%;width:min(100%,560px)}')).toBe('.a{max-width:90%;width:100%;width:min(100%,560px)}')
    // and where that limit is one of the two, the size is the other: the books' sheet, 560 on a tablet
    expect(css74('.a{width:min(100%,560px);max-width:100%}')).toBe('.a{width:560px;width:min(100%,560px);max-width:100%}')
    expect(css74('.a{width:200px;width:min(100%,560px)}')).toBe('.a{width:200px;width:min(100%,560px)}')
  })
  it('a share of a grid’s width is not told: the tiles of «الأذكار» and «المكتبة» are fewer when the words are large', () => {
    const min = (f: string) => /grid-template-columns:([^;}]*22%[^;}]*)/.exec(css74(read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/max\(4\.6rem, 22%\)/, 'max(4.6rem,22%)')))
    for (const f of ['src/theme/adhkar/adhkar-ink.css', 'src/theme/library/library-ink.css']) expect(min(f), f).not.toBeNull()
    for (const v of ['repeat(auto-fill,minmax(max(4.6rem,22%),1fr))', 'repeat(auto-fit,minmax(max(4.6rem,22%),1fr))']) expect(plainValue(v, { prop: 'grid-template-columns' })).toBe(v.replace('max(4.6rem,22%)', '4.6rem'))
    expect(plainValue('repeat(auto-fit,minmax(min(100%,max(8.4rem,calc(50% - 4px))),1fr))', { prop: 'grid-template-columns' })).toBe('repeat(auto-fit,minmax(8.4rem,1fr))')
    // every grid of the app's sheets with such a function: what stands before it for these web views keeps no share
    const files = (fs.readdirSync(path.join(WEB, 'src'), { recursive: true }) as string[]).filter((f) => f.endsWith('.css'))
    const grids: string[] = []
    const look = (f: string, nodes: ReturnType<typeof parse>): void => {
      for (const n of nodes) {
        if (n.kind === 'group') look(f, n.children)
        if (n.kind !== 'rule') continue
        const decls = parseDecls(n.body)
        for (const d of plainDecls(decls)) if (d.prop === 'grid-template-columns' && !decls.includes(d)) grids.push(`${path.basename(f)}: ${d.value}`)
      }
    }
    for (const f of files) look(f, parse(read(`src/${f}`).replace(/\/\*[\s\S]*?\*\//g, '')))
    expect([...new Set(grids.map((g) => g.split(':')[0]))].sort()).toEqual(['adhkar-ink.css', 'ask-premium.css', 'display.css', 'larger-text.css', 'library-ink.css', 'nm-premium.css'])
    expect(grids.filter((g) => /%/.test(g))).toEqual([])
  })
  it('a summary laid out as a row has no triangle, one that is a list item keeps its own', () => {
    expect(css74('.a>summary,.b summary{display:flex}')).toBe(`.a>summary,.b summary{display:flex}${GATE}{.a>summary::-webkit-details-marker,.b summary::-webkit-details-marker{display:none}}`)
    for (const c of ['.a summary{color:red}', '.a summary{display:list-item}', '.sh-summary{display:flex}', '.a summary svg{display:flex}']) expect(css74(c)).toBe(c)
  })
  it('every size of the app’s own sheets that can be worked out is right on both phones, but the two that are named', () => {
    const files = (fs.readdirSync(path.join(WEB, 'src'), { recursive: true }) as string[]).filter((f) => f.endsWith('.css'))
    const off: string[] = []
    let held = 0
    const look = (f: string, nodes: ReturnType<typeof parse>): void => {
      for (const n of nodes) {
        if (n.kind === 'group') look(f, n.children)
        if (n.kind !== 'rule') continue
        for (const { prop, value } of parseDecls(n.body))
          for (const word of /(?:^|[^\w-])(?:min|max|clamp)\(/.test(value) ? splitWords(value) : []) {
            if (!/(?:^|[^\w-])(?:min|max|clamp)\(/.test(word) || /%/.test(word)) continue
            const plain = plainValue(word, { prop })
            const by = PHONES.map((p) => Math.abs((lengthOn(word, p) ?? NaN) - (lengthOn(plain, p) ?? NaN)))
            if (by.some(Number.isNaN)) continue
            held++
            if (Math.max(...by) > 2 && !prop.startsWith('--')) off.push(`${path.basename(f)} ${prop}: ${word}`)
          }
      }
    }
    for (const f of files) look(f, parse(read(`src/${f}`).replace(/\/\*[\s\S]*?\*\//g, '')))
    expect(held).toBeGreaterThanOrEqual(35)
    // the books' sheet, 22 px too high of 742 on the larger phone; the opening ornament, 12 px too wide on the narrow one
    expect(off.sort()).toEqual(['kit.css max-width: calc(min(250px, 66vw) + (1rem - 16px) * 5.5)', 'library-premium.css max-height: min(88dvh, 720px)'])
  })
  // `all: revert` (Chrome 84) is how a lesson takes off the app's own classes: without it the app's gold edge stood round its card
  it('gives a lesson’s own sheet what takes the app’s card and button off it, and no other sheet', () => {
    for (const l of ['prayer', 'wudu', 'hajj']) {
      const src = read(`src/lessons/${l}/lesson.css`).replace(/\/\*[\s\S]*?\*\//g, '')
      expect(css74(src).startsWith(LESSON74), l).toBe(true)
    }
    expect(css74('.card{border:1px solid red}')).toBe('.card{border:1px solid red}')
    // over the app's one class, under the lesson's id
    expect(LESSON74).toMatch(/\.lsn-frame \.card\{border:0;display:block\}/)
    // under the ids, over «حبر»'s four classes: the button's inner line; and the step bar in one column is not the app's whole page
    for (const l of ['prayer', 'wudu', 'hajj']) for (const c of ['.btn', '.column']) expect(LESSON74).toMatch(new RegExp(`#lsn-${l} \\${c}[,{]`))
    expect(LESSON74).toMatch(/\.column\{width:auto;max-width:none;height:auto;padding:0;background:none\}/)
    // every class of the lessons' own words that the app dresses too with one class: named there, or without a rule that shows
    expect(read('src/lessons/stepper-fit.js')).toContain("nav.classList.toggle('column'")
  })
  it('groups of one condition that follow each other are one', () => {
    const M = '@supports not (top:max(1px,2px))'
    expect(css74('.a{width:min(100%,9px)}.b{color:red}')).toBe(`.a{width:9px;width:min(100%,9px)}${M}{.a{max-width:100%}}.b{color:red}`)
    expect(css74('.a{--x:min(1px,2px);--y:min(3px,4px)}')).toBe(`.a{--x:min(1px,2px);--y:min(3px,4px)}${M}{.a{--x:1px}.a{--y:3px}}`)
  })
  it('adds fallbacks before the declaration, a Chrome 74 copy behind GATE, and the polyfill marks', () => {
    expect(css74('.a{width:min(62vw,260px)}')).toBe(`.a{width:62vw;width:min(62vw,260px)}@supports not (top:max(1px,2px)){.a{max-width:260px}}`)
    expect(css74('.a{inset:0}')).toBe('.a{top:0;right:0;bottom:0;left:0;inset:0}')
    expect(css74('.a,.b:focus-visible{color:red}')).toBe(`.a,.b:focus-visible{color:red}${GATE}{.a{color:red}}`)
    expect(css74('.d{aspect-ratio:1200/865;background:red}')).toBe('.d{--ar74:1.387283 height;aspect-ratio:1200/865;background:red}')
    expect(css74('.t{aspect-ratio:3/4;height:38vh}')).toBe('.t{--ar74:0.75 width;aspect-ratio:3/4;height:38vh}')
    expect(css74('@media (width>=1px){.f{display:flex;gap:4px}}')).toBe('@media (width>=1px){.f{--gap74:1;display:flex;gap:4px}}')
    expect(css74('.a{color:red;gap:normal}')).toBe('.a{color:red;gap:normal}')
    // `anywhere` is Chrome 80's: a plain value before it, and none where the rule has its own
    expect(css74('.w{overflow-wrap:anywhere}')).toBe('.w{overflow-wrap:break-word;overflow-wrap:anywhere}')
    expect(css74('.w{overflow-wrap:anywhere!important}')).toBe('.w{overflow-wrap:break-word!important;overflow-wrap:anywhere!important}')
    for (const same of ['.w{word-break:break-word;overflow-wrap:anywhere}', '.w{overflow-wrap:break-word;overflow-wrap:anywhere}', '.w{overflow-wrap:normal}']) expect(css74(same)).toBe(same)
    expect(UA74.startsWith(GATE)).toBe(true)
  })
  // 27 December 2026, the independent review: with a var() or an env() beside it the old web view takes the line unread and keeps
  // it over the plain one before it. The reciter's bar stood under the screen's foot on Android 10 (read.css .rdr-foot)
  it('any other line that holds one of them beside a var() or an env() has a copy too, with the rule’s own plain value where it wrote one', () => {
    const M = '@supports not (top:max(1px,2px))'
    expect(css74('.f{bottom:14px;bottom:max(-6px,calc(14px - env(safe-area-inset-bottom,0px)))}')).toBe(`.f{bottom:14px;bottom:max(-6px,calc(14px - env(safe-area-inset-bottom,0px)))}${M}{.f{bottom:14px}}`)
    expect(css74('.v{padding:max(16px,env(safe-area-inset-top)) 16px}')).toBe(`.v{padding:16px 16px;padding:max(16px,env(safe-area-inset-top)) 16px}${M}{.v{padding:16px 16px}}`)
    expect(css74('.w{width:min(var(--a),100%)}')).toContain(`${M}{.w{width:var(--a);max-width:100%}}`)
    // a colour: a tint is the rule's own; two mixed are the page's, by night too, and not the day's written before them
    const C = '@supports not (color:color-mix(in srgb,red,blue))'
    expect(css74('.a{background:#c9a24a29;background:color-mix(in srgb,var(--gold) 16%,transparent)}')).toContain(`${C}{.a{background:#c9a24a29}}`)
    expect(css74('.a{background:#f3ebd9;background:color-mix(in srgb,var(--gold) 14%,var(--bg))}')).toContain(`${C}{.a{background:var(--bg)}}`)
    expect(css74('.a:focus-visible,.b{bottom:max(1px,var(--x))!important}')).toContain(`${M}{.b{bottom:1px!important}}`)
    // nothing of it where the plain line before it does hold: no var(), or a property the web view does not know
    for (const css of ['.a{margin:min(62vh,260px)}', '.a{inset:max(0px,env(safe-area-inset-top)) 0 0}', '.a{bottom:env(safe-area-inset-bottom)}', '.a{color:var(--x)}']) expect(css74(css)).not.toContain('@supports')
    // and the line that holds in the end is the one asked about
    expect(css74('.a{bottom:max(1px,var(--x));bottom:4px}')).not.toContain('@supports')
  })
  it('no line of the app’s own sheets is left that the old web view would take unread', () => {
    const files = (fs.readdirSync(path.join(WEB, 'src'), { recursive: true }) as string[]).filter((f) => f.endsWith('.css'))
    let held = 0
    const rules = (nodes: ReturnType<typeof parse>, see: (prelude: string, body: string) => void): void => nodes.forEach((n) => (n.kind === 'rule' ? see(n.prelude, n.body) : n.kind === 'group' ? rules(n.children, see) : undefined))
    for (const f of files) {
      const src = read(`src/${f}`).replace(/\/\*[\s\S]*?\*\//g, '')
      rules(parse(src), (prelude, body) => {
        const decls = parseDecls(body)
        for (const d of decls) {
          if (d.prop.startsWith('--') || !/(?:^|[^\w-])(?:var|env)\(/.test(d.value) || !gateFor(d.value)) continue
          const t = takenUnread(d, decls)
          expect(t, `${f} ${prelude.trim()} ${d.prop}: nothing plain stands for ${d.value}`).not.toBe('none')
          if (t) held++
        }
      })
    }
    expect(held).toBeGreaterThanOrEqual(40)
  })
  it('gives `overflow: clip` its hidden, and the two sides of margin-inline, padding-inline and border-block', () => {
    expect(css74('.a{overflow:clip}')).toBe('.a{overflow:hidden;overflow:clip}')
    expect(css74('.a{overflow:clip visible}')).toBe('.a{overflow:hidden;overflow:clip visible}')
    // a page that scrolls down still does (the first opening's in «حبر»)
    expect(css74('.a{overflow:clip auto}')).toBe('.a{overflow:hidden auto;overflow:clip auto}')
    for (const same of ['.a{overflow-x:clip}', '.a{overflow:hidden}']) expect(css74(same)).toBe(same)
    expect(css74('.a{margin-inline:calc(-1 * var(--s))}')).toBe('.a{margin-inline-start:calc(-1 * var(--s));margin-inline-end:calc(-1 * var(--s));margin-inline:calc(-1 * var(--s))}')
    expect(css74('.a{padding:1px 0 0;padding-inline:calc(var(--s) + 3px) 36px}')).toBe('.a{padding:1px 0 0;padding-inline-start:calc(var(--s) + 3px);padding-inline-end:36px;padding-inline:calc(var(--s) + 3px) 36px}')
    expect(css74('.a{border-block:1px solid var(--h)}')).toBe('.a{border-top:1px solid var(--h);border-bottom:1px solid var(--h);border-block:1px solid var(--h)}')
  })
  it('nothing in the app is placed by translate, scale or rotate of their own (Chrome 104): a card stood half its size off on an old web view', () => {
    const files = (fs.readdirSync(path.join(WEB, 'src'), { recursive: true }) as string[]).filter((f) => f.endsWith('.css'))
    for (const f of files) expect(read(`src/${f}`).replace(/\/\*[\s\S]*?\*\//g, '').match(/(?:^|[;{]\s*)(?:translate|scale|rotate)\s*:/m), f).toBeNull()
  })
  // 27 December 2026: «--mh-extra: max(…)» left the home's hero 0 high on Android 10 (its height a calc() with it): the page began
  // at the qibla's star, the arch, the date and «مسلم» gone. Nothing before the value can stand for it in a custom property.
  it('a custom property with one of them is followed by a copy for the web views without it, and for them alone', () => {
    const M = '@supports not (top:max(1px,2px))'
    expect(css74('.v{--mh-extra:max(0px,env(safe-area-inset-top,0px) + 8px - 50px * var(--s,1));color:red}')).toBe(
      `.v{--mh-extra:max(0px,env(safe-area-inset-top,0px) + 8px - 50px * var(--s,1));color:red}${M}{.v{--mh-extra:0px}}`,
    )
    // what it comes to on a phone of 360 × 640, never one part of it that goes on growing with the screen
    expect(customPlain('max(-6px,calc(14px - env(safe-area-inset-bottom,0px)))')).toEqual({ gate: M, value: '14px' })
    expect(customPlain('min(100vw,46vh,600px)')).toEqual({ gate: M, value: '294.4px' })
    expect(customPlain('max(240px,min(342px,88vw,calc(100dvh - 330px - env(safe-area-inset-top) - env(safe-area-inset-bottom))))')).toEqual({
      gate: '@supports not ((top:max(1px,2px)) and (top:1dvh))',
      value: '310px',
    })
    expect(customPlain('color-mix(in srgb,var(--muted) 85%,var(--text))')).toEqual({ gate: '@supports not (color:color-mix(in srgb,red,blue))', value: 'var(--muted)' })
    // in a media query it stays there, and a selector Chrome 74 drops brings its own copy
    expect(css74('@media (width>=1px){.a{--w:min(1px,2px)}}')).toBe(`@media (width>=1px){.a{--w:min(1px,2px)}${M}{.a{--w:1px}}}`)
    expect(css74('.a,.b:focus-visible{--w:min(1px,2px)}')).toBe(`.a,.b:focus-visible{--w:min(1px,2px)}${GATE}{.a{--w:min(1px,2px)}}${M}{.a{--w:1px}}`)
    for (const same of ['.a{--w:calc(1px + env(safe-area-inset-top))}', '.a{--w:var(--x)}', '.a{--ease:cubic-bezier(.3,.1,.2,1)}', '.a{--c:color-mix(in srgb,var(--gold) 45%,transparent)}']) expect(css74(same)).toBe(same)
    // lengths as they are written, minified or not; nothing for what cannot be told
    for (const [v, n] of [['12px', 12], ['.5rem', 8], ['10px + 2 * 3px - 1px', 15], ['calc((100vw - 60px) / 2)', 150], ['clamp(1px,50vw,90px)', 90], ['100svh', 640]] as const) expect(px360(v), v).toBeCloseTo(n, 6)
    for (const v of ['50%', 'var(--x)', '1px 2px', 'auto', '#fff', 'min(1px,var(--x))']) expect(px360(v), v).toBeUndefined()
  })
  it('no variable of the app’s own sheets is left that the old web view would read and could not use', () => {
    const files = (fs.readdirSync(path.join(WEB, 'src'), { recursive: true }) as string[]).filter((f) => f.endsWith('.css'))
    let held = 0
    for (const f of files) {
      const src = read(`src/${f}`).replace(/\/\*[\s\S]*?\*\//g, '')
      for (const [, name, value] of src.matchAll(/(?<![\w-])(--[\w-]+)\s*:\s*([^;{}]+)/g)) {
        if (!/(?:^|[^\w-])(?:min|max|clamp)\(|\d[dsl]v[hw]\b/.test(value)) continue
        held++
        expect(customPlain(value.trim()), `${f} ${name}`).toBeDefined()
        expect(css74(src), `${f} ${name}`).toContain(`{${name}:${customPlain(value.trim())!.value}}`)
      }
    }
    expect(held).toBeGreaterThanOrEqual(7)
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
      nodes.flatMap((n) => (n.kind === 'rule' ? [n.prelude.trim()] : n.kind === 'group' && n.prelude !== GATE && !/^@supports not \(\(?(?:top:max|top:1dvh|color:color-mix)/.test(n.prelude) ? rules(n.children) : []))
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

describe('webview74-polyfills.js: a file read whole (Chrome 76)', () => {
  it('Blob.text and Blob.arrayBuffer where they are missing: a backup and a recording, letter for letter and byte for byte', async () => {
    // Node's own Blob under a prototype that has neither
    class Old {
      constructor(public real: Blob) {}
    }
    const sandbox = { Intl, setTimeout, Blob: Old, Response: class { constructor(b: Old) { return new Response(b.real) } } }
    vm.runInNewContext(POLYFILLS, sandbox)
    const kept = new Old(new Blob(['{"v":1,"name":"الرياض"}'])) as unknown as Blob
    expect(await kept.text()).toBe('{"v":1,"name":"الرياض"}')
    const sound = new Old(new Blob([new Uint8Array([0, 255, 128, 7])])) as unknown as Blob
    expect([...new Uint8Array(await sound.arrayBuffer())]).toEqual([0, 255, 128, 7])
  })
  it('a web view that has them keeps its own', () => {
    class Now {
      text() {}
      arrayBuffer() {}
    }
    const [text, bytes] = [Now.prototype.text, Now.prototype.arrayBuffer]
    vm.runInNewContext(POLYFILLS, { Intl, setTimeout, Blob: Now, Response })
    expect([Now.prototype.text, Now.prototype.arrayBuffer]).toEqual([text, bytes])
  })
})

describe('webview74-polyfills.js: the gap of a flex box (Chrome 84)', () => {
  class Box {
    nodeType = 1
    nextSibling: Box | null = null
    offsetTop = 0
    offsetHeight = 0
    scrollHeight = 0
    set: Record<string, string> = {}
    drawn: Record<string, Record<string, string>> = {}
    at: Record<string, string> = {}
    getAttribute = (n: string) => this.at[n] ?? null
    setAttribute = (n: string, v: string) => void (this.at[n] = v)
    removeAttribute = (n: string) => void delete this.at[n]
    hasAttribute = (n: string) => n in this.at
    style = {
      cssText: '',
      getPropertyValue: (p: string) => this.set[p] ?? '',
      setProperty: (p: string, v: string) => void (this.set[p] = v),
      removeProperty: (p: string) => void delete this.set[p],
    }
    constructor(readonly css: Record<string, string>, readonly by: string, readonly kids: Box[] = []) {
      kids.forEach((k, i) => (k.nextSibling = kids[i + 1] ?? null))
    }
    get firstChild() {
      return this.kids[0] ?? null
    }
    appendChild() {}
    removeChild() {}
  }
  /** The rules of the sheets the page has adopted: a <style> of a script the app's policy refuses. */
  const ADOPTED: string[] = []
  const HEARD: Record<string, (e: object) => void> = {}
  let ROOT: Box
  /** The polyfill in a page of these boxes, `by` what each is found by: a class in a style sheet, or its own style. */
  const run = (...boxes: Box[]) => {
    const rule = { type: 1, selectorText: '.row', style: { getPropertyValue: (p: string) => (p === '--gap74' ? '1' : '') } }
    vm.runInNewContext(POLYFILLS, {
      Intl,
      setTimeout,
      CSS: { supports: () => false },
      document: {
        documentElement: (ROOT = new Box({}, '')),
        createElement: () => new Box({}, ''),
        styleSheets: [{ cssRules: [rule] }],
        querySelectorAll: (sel: string) => boxes.filter((b) => sel.split(',').some((s) => (s.startsWith('[style*=') ? b.by.includes(s.slice(9, -2)) : b.by === s))),
      },
      getComputedStyle: (b: Box, pseudo?: string) => pseudo ? { display: 'block', position: 'static', getPropertyValue: () => '0px', ...b.drawn[pseudo] } : ({ display: 'block', position: 'static', direction: 'rtl', flexDirection: 'row', flexWrap: 'nowrap', getPropertyValue: () => '0px', ...b.css }),
      CSSStyleSheet: class {
        replaceSync(t: string) {
          ADOPTED.push(t)
        }
      },
      ResizeObserver: class {},
      MutationObserver: class {
        observe() {}
      },
      requestAnimationFrame: (f: () => void) => f(),
      addEventListener: (type: string, f: (e: object) => void) => void (HEARD[type] = f),
      innerWidth: 390,
    })
  }
  const two = () => [new Box({}, ''), new Box({}, '')]
  it('a class’s, and one written on the element itself', () => {
    const [a, b, c] = [two(), two(), two()]
    run(
      new Box({ display: 'flex', columnGap: '6px', rowGap: '6px' }, '.row', a),
      // the share sheet's two choices, and the tasbih's limits beside «إعادة»
      new Box({ display: 'flex', flexDirection: 'column', columnGap: '10px', rowGap: '10px' }, 'display: flex; flex-direction: column; gap: 10px; margin-top: 14px;', b),
      new Box({ display: 'flex', flexWrap: 'wrap', columnGap: '8px', rowGap: '8px' }, 'display: flex; flex-wrap: wrap; gap: 8px;', c),
    )
    expect([a, b, c].map((x) => x.map((k) => k.set))).toEqual([
      [{}, { 'margin-right': '6px' }],
      [{}, { 'margin-top': '10px' }],
      [{}, { 'margin-right': '8px' }],
    ])
  })
  // the plan's hadith on Android 10: «صحيح» lay against «متفق عليه» in the English line, its gap on the far side of it
  it('on the side the box starts from, whatever the direction of the item', () => {
    const item = (direction: string) => new Box({ direction }, '')
    const row = (direction: string, more: Record<string, string>, ...kids: Box[]) => (run(new Box({ display: 'flex', direction, columnGap: '8px', rowGap: '0px', ...more }, '.row', kids)), kids.map((k) => k.set))
    expect(row('ltr', {}, item('ltr'), item('rtl'), item('ltr'))).toEqual([{}, { 'margin-left': '8px' }, { 'margin-left': '8px' }])
    expect(row('rtl', {}, item('rtl'), item('ltr'))).toEqual([{}, { 'margin-right': '8px' }])
    expect(row('ltr', { flexDirection: 'row-reverse' }, item('ltr'), item('rtl'))).toEqual([{}, { 'margin-right': '8px' }])
  })
  // the situations and the adhkar in «حبر»: the grade stands before who relates the hadith by its `order`, and «صحيح» lay against «رواه مسلم»
  it('by the order the items stand in, not by their place in the page', () => {
    const [by, grade, more] = [new Box({}, ''), new Box({ order: '-1' }, ''), new Box({}, '')]
    run(new Box({ display: 'flex', columnGap: '12px' }, '.row', [by, grade, more]))
    expect([by, grade, more].map((b) => b.set)).toEqual([{ 'margin-right': '12px' }, {}, { 'margin-right': '12px' }])
  })
  // the qibla's rows and the calendar's «القادم»: the arrow and the day are pushed to the row's end by an auto margin
  it('an item pushed away by an auto margin: the gap is on the far side of the one before it', () => {
    const pushed = Object.assign(new Box({}, ''), { computedStyleMap: () => ({ get: (p: string) => (p === 'margin-right' ? 'auto' : '0px') }) })
    const [words, last] = [new Box({}, ''), new Box({}, '')]
    run(new Box({ display: 'flex', columnGap: '12px' }, '.row', [words, pushed, last]))
    expect([words, pushed, last].map((b) => b.set)).toEqual([{ 'margin-left': '12px' }, {}, { 'margin-right': '12px' }])
  })
  it('a child with no box of its own leaves its place to what is in it: the sura’s name, its order and its count', () => {
    const [name, order, count, aside] = [new Box({}, ''), new Box({}, ''), new Box({}, ''), new Box({}, '')]
    const inner = new Box({ display: 'contents' }, '', [name, order, count])
    run(new Box({ display: 'flex', columnGap: '6px' }, '.row', [inner, aside]))
    expect([inner, name, order, count, aside].map((b) => b.set)).toEqual([{}, {}, { 'margin-right': '6px' }, { 'margin-right': '6px' }, { 'margin-right': '6px' }])
  })
  // the headings of the Ramadan page on Android 10: the ornament a heading draws before its words lay against them
  it('between the items and what the box draws before and after them', () => {
    const box = (drawn: Record<string, Record<string, string>>, kids: Box[], css: Record<string, string> = {}) => Object.assign(new Box({ display: 'flex', columnGap: '10px', rowGap: '10px', ...css }, '.row', kids), { drawn })
    const both = { ':before': { content: '""' }, ':after': { content: '""' } }
    const [a, b, c, d] = [box(both, two()), box({ ':before': { content: '""', position: 'absolute' }, ':after': { content: 'none' } }, two()), box(both, two(), { flexDirection: 'column' }), box(both, [])]
    run(a, b, c, d)
    expect([a, b, c, d].map((x) => [x.at['data-gap74'], x.set])).toEqual([
      ['b a', { '--gap74b': '0px 0px 0px 10px', '--gap74a': '0px 10px 0px 0px' }],
      [undefined, {}],
      ['b a', { '--gap74b': '0px 0px 10px 0px', '--gap74a': '10px 0px 0px 0px' }],
      ['b', { '--gap74b': '0px 0px 0px 10px' }],
    ])
    expect(a.kids.map((k) => k.set)).toEqual([{}, { 'margin-right': '10px' }])
    expect(ADOPTED.join('')).toContain('[data-gap74~=b]:before{margin:var(--gap74b)!important}[data-gap74~=a]:after{margin:var(--gap74a)!important}')
  })
  // the tasbih's phrases on Android 10: «لا إله إلا الله» lay against «الله أكبر», in a line it had room in without its gap alone
  it('an item that begins a line stays in it, though without its gap it has room in the line above', () => {
    const [a, b, c] = [new Box({}, ''), new Box({}, ''), new Box({}, '')]
    const kids = [a, b, c]
    for (const k of kids) k.offsetHeight = 40
    Object.defineProperty(c, 'offsetTop', { get: () => (c.set['margin-right'] || b.set['margin-left'] ? 48 : 0) + (c.set['margin-top'] ? 0 : 0) })
    run(new Box({ display: 'flex', flexWrap: 'wrap', columnGap: '8px', rowGap: '8px' }, '.row', kids))
    expect(kids.map((k) => k.set)).toEqual([{}, { 'margin-right': '8px', 'margin-left': '8px' }, { 'margin-top': '8px' }])
    expect(c.offsetTop).toBe(48)
  })
  // the steps of the Hajj lesson on Android 10: a dot of 6 px, back in the line above with the row gap of 4 px over it, stood lower than its
  // line's own middle and was taken for a dot of the next one; it lay against the dot before it
  it('and so does one lower than the line it went back to by no more than the row gap it was given', () => {
    const [a, b, c] = [new Box({}, ''), new Box({}, ''), new Box({}, '')]
    const kids = [a, b, c]
    for (const k of kids) k.offsetHeight = 6
    Object.defineProperty(c, 'offsetTop', { get: () => (c.set['margin-right'] || b.set['margin-left'] ? 6 : 0) + parseFloat(c.set['margin-top'] ?? '0') })
    run(new Box({ display: 'flex', flexWrap: 'wrap', columnGap: '4px', rowGap: '4px' }, '.row', kids))
    expect(kids.map((k) => k.set)).toEqual([{}, { 'margin-right': '4px', 'margin-left': '4px' }, { 'margin-top': '4px' }])
    expect(c.offsetTop).toBe(10)
  })
  // the ready designs in the settings on Android 10: each picture as narrow as its own name («Default» half the others)
  it('a button that draws a picture as wide as itself is not a centred column: before Chrome 83 that makes its children as narrow as its words', () => {
    const css = (f: string) => read(`src/${f}`).replace(/\/\*[\s\S]*?\*\//g, '')
    for (const [file, button, pic] of [
      ['v2/home/sky/look-settings.css', '.v2-look', '.v2-look-pic'],
      ['v2/home/builder/builder.css', '.bd-opt.is-big', '.bd-opt.is-big .bd-opt-pic'],
      ['v2/polish/settings/settings-premium.css', '.sp-ornate .sp-look-th', '.sp-ornate .sp-look-pic'],
      // the books' spines: no title and no gold lines on Android 10 (the walk's pictures, 27 December 2026)
      ['library/premium/library-premium.css', '.lbp-sp', '.lbp-cap'],
    ]) {
      const of = (sel: string) => css(file).match(new RegExp(`(?:^|\\})\\s*${sel.replace(/\./g, '\\.')} \\{([^}]*)\\}`))?.[1] ?? ''
      expect(of(pic), pic).toMatch(/width: 100%/)
      expect(of(button), button).toMatch(/align-items: stretch/)
    }
  })
  // 27 December 2026, the independent review: the fill-ins wrote their rules in a <style> of their own, which the app's policy refuses, and so did
  // the 1439 print's palettes (web/e2e/csp-styles-1227.spec.ts). sky-test.ts is a tool of the tests alone
  it('no script of the app writes a <style>, nor a style attribute into markup: its content policy refuses both', () => {
    expect(read('public/_headers')).toMatch(/style-src 'self';/)
    const made = (fs.readdirSync(path.join(WEB, 'src'), { recursive: true }) as string[]).filter((f) => /\.(?:tsx?|js)$/.test(f) && /createElement\((['"`])style\1\)|<style[ >]|setAttribute(?:NS)?\([^)]*(['"`])style\2|\sstyle=\\?["']/.test(read(`src/${f}`).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')))
    expect(made).toEqual(['sky-test.ts'])
  })
  it('no ring round what a finger touched, and the ring again once a key moves the focus', () => {
    run()
    // (but the dashed edge of «هدف خاص بك», an outline that is no ring)
    expect(ADOPTED.join('')).toContain('html[data-touch74] :focus:not(input):not(textarea):not(select):not(.is-own){outline:0}')
    expect(read('src/v2/polish/goals/goals-premium.css')).toMatch(/\.gp-chip\.is-own \{[^}]*outline: 1\.4px dashed/)
    const touched = () => ROOT.hasAttribute('data-touch74')
    expect(touched()).toBe(false)
    HEARD.pointerdown({})
    expect(touched()).toBe(true)
    // the keys of the keyboard on the glass move no focus
    HEARD.keydown({ key: 'Unidentified' })
    expect(touched()).toBe(true)
    HEARD.keydown({ key: 'Tab' })
    expect(touched()).toBe(false)
    // any key brings it back, but the letters typed in a field
    HEARD.pointerdown({})
    HEARD.keydown({ key: 'a', target: { tagName: 'TEXTAREA' } })
    expect(touched()).toBe(true)
    HEARD.keydown({ key: 'Escape', target: { tagName: 'DIV' } })
    expect(touched()).toBe(false)
  })
  // 27 December 2026, on the emulator with Android 10: an orange ring of the web view's own inside the question's box. A field whose ring is
  // another's (its box's) says so for every web view, not for :focus-visible alone, which Chrome 74 does not know
  it('a text field without a ring of its own says so in its plain rule, not for :focus-visible alone', () => {
    const src = (fs.readdirSync(path.join(WEB, 'src'), { recursive: true }) as string[]).map((f) => `src/${f}`)
    const tsx = src.filter((f) => f.endsWith('.tsx')).map(read).join('\n')
    const fields = new Set([...tsx.matchAll(/<(?:textarea|input)\b[^>]*?className="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)).map((c) => `.${c}`))
    expect(fields.has('.lp-input')).toBe(true)
    const css = src.filter((f) => f.endsWith('.css')).map((f) => read(f).replace(/\/\*[\s\S]*?\*\//g, '')).join('\n')
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap((m) => m[1].split(',').map((sel) => ({ sel: sel.trim(), bare: /outline:\s*(?:none|0)\s*;/.test(m[2]) })))
    const plain = new Set(rules.filter((r) => r.bare).map((r) => r.sel))
    const isField = (sel: string) => /(?:^|[\s>+~])(?:textarea|input)[^\s>+~]*$/.test(sel) || fields.has(sel.split(/[\s>+~]+/).pop()!)
    const late = rules.filter((r) => r.bare && /:focus-visible$/.test(r.sel)).map((r) => r.sel.replace(/:focus-visible$/, '')).filter(isField)
    expect(late).toEqual(expect.arrayContaining(['.lp-input', '.ask-card textarea']))
    expect(late.filter((sel) => !plain.has(sel))).toEqual([])
    expect(plain.has('.composer:not(.is-home) textarea')).toBe(true)
  })
  it('and its box shows where the writing is: the searches of the reciters and of the Mushaf as the languages’ own', () => {
    for (const [f, box] of [['src/v2/lang/lang.css', '.lp-search'], ['src/v2/reading/reading.css', '.rd-search'], ['src/v2/polish/reciters/reciters-premium.css', '.rcp .rd-search'], ['src/theme/kit/kit.css', '.ik-search'], ['src/v2/answer/answer.css', '.composer:not(.is-home) form']] as const)
      expect(read(f), box).toMatch(new RegExp(`(?:^|\\n)${box.replace(/[.()]/g, '\\$&')}:focus-within \\{\\n\\s*(?:border-color|box-shadow|outline):\\s`))
  })
  it('on a second line, over it alone', () => {
    const c = two()
    c[1].offsetTop = 52
    run(new Box({ display: 'flex', flexWrap: 'wrap', columnGap: '8px', rowGap: '8px' }, 'display: flex; flex-wrap: wrap; gap: 8px;', c))
    expect(c.map((k) => k.set)).toEqual([{}, { 'margin-top': '8px' }])
  })
  it('an item centred beside a taller one is on its line still: it keeps the gap before it, and goes no lower', () => {
    const at = (top: number, height: number) => Object.assign(new Box({}, ''), { offsetTop: top, offsetHeight: height })
    const row = (...kids: Box[]) => (run(new Box({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '16px', rowGap: '4px' }, '.row', kids)), kids.map((k) => k.set))
    // the reading options' «repeat»: a name with a line under it, 43 points high, and its value, 20, in the middle of it
    expect(row(at(0, 43), at(11.5, 20))).toEqual([{}, { 'margin-right': '16px' }])
    // the taller one second, and a third as low as the first
    expect(row(at(11, 20), at(0, 43), at(11, 20))).toEqual([{}, { 'margin-right': '16px' }, { 'margin-right': '16px' }])
    // and a true second line under them, two items on it, the second of them centred
    expect(row(at(0, 43), at(11, 20), at(43, 40), at(53, 20))).toEqual([{}, { 'margin-right': '16px' }, { 'margin-top': '4px' }, { 'margin-right': '16px', 'margin-top': '4px' }])
  })
})

// The cards (src/v2/cards) on Chrome 74: roundRect (Chrome 99), the context's direction and TextMetrics'
// actualBoundingBox* (Chrome 77), checked against a stand-in canvas that records what it is asked. On the emulator
// (Android 10, WebView 74) the text drawn with them matched Android 14's WebView 113 to 5 of 255 in every pixel.
describe('webview74-polyfills.js: the isolating marks (Chrome 77)', () => {
  /** A page's text nodes, as far as the fill-in sees them. */
  function page(revert: boolean, dir = 'ltr') {
    class Node {
      kept = ''
      get nodeValue() {
        return this.kept
      }
      set nodeValue(v: string) {
        this.kept = v
      }
      get textContent() {
        return this.kept
      }
      set textContent(v: string) {
        this.kept = v
      }
    }
    class CharacterData extends Node {
      get data() {
        return this.kept
      }
      set data(v: string) {
        this.kept = v
      }
    }
    class Document {
      createTextNode(t: string) {
        const n = new CharacterData()
        n.kept = t
        return n
      }
    }
    const said: string[] = []
    class C {
      fillText(t: string, x: number) {
        said.push(`${t}@${x}`)
      }
    }
    vm.runInNewContext(POLYFILLS, { Intl, Node, CharacterData, Document, CanvasRenderingContext2D: C, document: { documentElement: { dir, appendChild: () => 0, removeChild: () => 0 }, createElement: () => ({ style: {}, appendChild: () => 0, scrollHeight: 1, offsetHeight: 1 }) }, CSS: { supports: (p: string) => p !== 'color' || revert } })
    const d = new Document()
    const all = (t: string) => {
      const a = d.createTextNode(t)
      const [b, c, e] = [new CharacterData(), new CharacterData(), new Node()]
      b.nodeValue = t
      c.data = t
      e.textContent = t
      new C().fillText(t, 7)
      expect(said.pop()).toBe(`${a.kept}@7`)
      expect([b.kept, c.kept, e.kept]).toEqual([a.kept, a.kept, a.kept])
      return a.kept
    }
    return all
  }
  const [L, R, END] = ['\u202a', '\u202b', '\u202c']
  it('the qibla’s number and the rest are given the embedding of the same direction, closed as they were', () => {
    // the outermost stands between two marks of the page's own direction: an embedding is not neutral to its neighbours
    const text = (t: string) => {
      const [a, b] = [page(false)(t), page(false, 'rtl')(t)]
      expect(b).toBe(a.replace(/\u200e/g, '\u200f'))
      const bare = a.replace(new RegExp(`\u200e([${L}${R}])`, 'g'), '$1').replace(new RegExp(`${END}\u200e`, 'g'), END)
      expect(bare).not.toMatch(/[\u200e\u200f\u2066-\u2069]/)
      return bare
    }
    expect(page(false, 'rtl')('القبلة \u2067٢٤٤°\u2069')).toBe(`القبلة \u200f${R}٢٤٤°${END}\u200f`)
    expect(page(false)('\u2068آل عمران\u2069 1–200')).toBe(`\u200e${R}آل عمران${END}\u200e 1–200`)
    expect(page(false)('\u2067a \u2066b\u2069 c\u2069')).toBe(`\u200e${R}a ${L}b${END} c${END}\u200e`)
    expect(text('القبلة \u2067٢٤٤°\u2069')).toBe(`القبلة ${R}٢٤٤°${END}`)
    expect(text('Qibla \u2066244°\u2069')).toBe(`Qibla ${L}244°${END}`)
    // a name takes the direction of its first letter, whatever stands before it
    expect(text('Surah \u2068الفاتحة\u2069 1')).toBe(`Surah ${R}الفاتحة${END} 1`)
    expect(text('سورة \u2068«12 Al-Fatiha»\u2069')).toBe(`سورة ${L}«12 Al-Fatiha»${END}`)
    expect(text('\u2068٢٤٤\u2069')).toBe(`${L}٢٤٤${END}`)
    expect(text('\u2067a \u2066b\u2069 c\u2069')).toBe(`${R}a ${L}b${END} c${END}`)
    // one left open is closed, one closed before it was opened is dropped
    expect(text('\u2069a\u2067b')).toBe(`a${R}b${END}`)
    expect(text('قل هو الله أحد')).toBe('قل هو الله أحد')
  })
  it('a web view that knows them is left as it is', () => {
    expect(page(true)('القبلة \u2067٢٤٤°\u2069')).toBe('القبلة \u2067٢٤٤°\u2069')
  })
})
describe('webview74-polyfills.js: the canvas of the cards', () => {
  type Call = [string, ...unknown[]]
  class El {
    attrs = new Map<string, string>()
    parent: El | null = null
    kids: El[] = []
    style = { cssText: '' }
    width = 0
    height = 0
    ctx: unknown = null
    constructor(readonly tag: string) {}
    get isConnected(): boolean {
      for (let p: El | null = this; p; p = p.parent) if (p.tag === '#root') return true
      return false
    }
    setAttribute(k: string, v: string) {
      this.attrs.set(k, v)
    }
    getAttribute(k: string) {
      return this.attrs.get(k) ?? null
    }
    removeAttribute(k: string) {
      this.attrs.delete(k)
    }
    appendChild(c: El) {
      if (c.parent) c.parent.removeChild(c)
      c.parent = this
      this.kids.push(c)
      return c
    }
    removeChild(c: El) {
      this.kids = this.kids.filter((k) => k !== c)
      c.parent = null
      return c
    }
  }
  /** Chrome 74's context, as far as the polyfills see it; `ink`: the box the stand-in "draws" about a fillText's point. */
  function chrome74(ink = { up: 12, down: 5, before: 30, after: 0 }) {
    const calls: Call[] = []
    const root = new El('#root')
    const body = root.appendChild(new El('body'))
    class TextMetrics {}
    class C {
      canvas!: El
      font = '10px sans-serif'
      textAlign = 'start'
      textBaseline = 'alphabetic'
      last = { x: 0, y: 0 }
      save() {
        calls.push(['save'])
      }
      restore() {
        calls.push(['restore'])
      }
      measureText(t: string) {
        calls.push(['measureText', t, this.canvas.getAttribute('dir'), this.canvas.isConnected])
        return Object.assign(new TextMetrics(), { width: 40 })
      }
      fillText(t: string, x: number, y: number) {
        this.last = { x, y }
        calls.push(['fillText', t, this.canvas.getAttribute('dir'), this.canvas.isConnected])
      }
      strokeText(t: string) {
        calls.push(['strokeText', t, this.canvas.getAttribute('dir'), this.canvas.isConnected])
      }
      getImageData(_x: number, _y: number, w: number, h: number) {
        const data = new Uint8ClampedArray(w * h * 4)
        const { x, y } = this.last
        for (let r = y - ink.up; r < y + ink.down; r++) for (let c = x - ink.before; c < x + ink.after; c++) data[(r * w + c) * 4 + 3] = 255
        return { data }
      }
    }
    for (const m of ['moveTo', 'lineTo', 'ellipse', 'closePath']) (C.prototype as unknown as Record<string, unknown>)[m] = (...a: number[]) => calls.push([m, ...a.map((v) => Math.round(v * 100) / 100)])
    const canvas = () => {
      const el = new El('canvas')
      const ctx = new C()
      ctx.canvas = el
      el.ctx = ctx
      return el
    }
    const fontsDone: (() => void)[] = []
    const document = {
      body,
      documentElement: root,
      fonts: { addEventListener: (type: string, f: () => void) => type === 'loadingdone' && fontsDone.push(f) },
      // createElement('canvas').getContext('2d'): the canvas's own context
      createElement: (tag: string) => {
        if (tag !== 'canvas') return new El(tag)
        const el = canvas()
        return Object.assign(el, { getContext: () => el.ctx })
      },
    }
    const getComputedStyle = (el: El) => ({ direction: el.getAttribute('dir') === 'rtl' ? 'rtl' : 'ltr' })
    vm.runInNewContext(POLYFILLS, { Intl, CanvasRenderingContext2D: C, TextMetrics, document, getComputedStyle })
    return { C, calls, canvas, body, fontsLoaded: () => fontsDone.forEach((f) => f()) }
  }

  it('roundRect: the path of the spec for one radius, two, a negative width and height, and radii too long', () => {
    const { C, calls, canvas } = chrome74()
    const ctx = canvas().ctx as InstanceType<typeof C> & { roundRect: (...a: unknown[]) => void }
    ctx.roundRect(10, 20, 100, 60, 30)
    expect(calls.splice(0)).toEqual([
      ['moveTo', 40, 20], ['lineTo', 80, 20], ['ellipse', 80, 50, 30, 30, 0, -1.57, 0], ['lineTo', 110, 50], ['ellipse', 80, 50, 30, 30, 0, 0, 1.57],
      ['lineTo', 40, 80], ['ellipse', 40, 50, 30, 30, 0, 1.57, 3.14], ['lineTo', 10, 50], ['ellipse', 40, 50, 30, 30, 0, 3.14, 4.71], ['closePath'], ['moveTo', 10, 20],
    ])
    // [10, 40] drawn from the far corner: the same corners as from the near one (upper left 10, upper right 40)
    ctx.roundRect(290, 110, -120, -60, [10, 40])
    expect(calls.splice(0).filter((c) => c[0] === 'ellipse').map((c) => [c[1], c[2], c[3]])).toEqual([[250, 90, 40], [280, 100, 10], [210, 70, 40], [180, 60, 10]])
    // two radii of 80 on a side of 100: every radius scaled by 100/160
    ctx.roundRect(0, 0, 100, 100, [80])
    expect(calls.splice(0).find((c) => c[0] === 'ellipse')?.slice(3, 5)).toEqual([50, 50])
    ctx.roundRect(0, 0, 10, 10, 0)
    expect(calls.splice(0).filter((c) => c[0] === 'ellipse')).toEqual([])
    expect(() => ctx.roundRect(0, 0, 10, 10, [1, 2, 3, 4, 5])).toThrow(/5 radii are not 1 to 4/)
    expect(() => ctx.roundRect(0, 0, 10, 10, -1)).toThrow(/a radius is negative/)
  })

  it('direction: kept per context with save and restore, «inherit» read as left to right outside the page', () => {
    const { C, canvas } = chrome74()
    const ctx = canvas().ctx as InstanceType<typeof C> & { direction: string }
    expect(ctx.direction).toBe('ltr')
    ctx.direction = 'rtl'
    ctx.save()
    ctx.direction = 'ltr'
    ctx.direction = 'sideways' as never
    expect(ctx.direction).toBe('ltr')
    ctx.restore()
    expect(ctx.direction).toBe('rtl')
    expect((canvas().ctx as { direction: string }).direction).toBe('ltr')
  })

  it('direction: each text call made with the canvas in that direction, in the page for the call, then as it was', () => {
    const { C, calls, canvas, body } = chrome74()
    const el = canvas()
    const ctx = el.ctx as InstanceType<typeof C> & { direction: string }
    ctx.fillText('a', 0, 0)
    ctx.direction = 'rtl'
    ctx.fillText('b', 0, 0)
    ctx.strokeText('c', 0, 0)
    ctx.measureText('d')
    expect(calls.filter((c) => /Text$/.test(c[0]))).toEqual([['fillText', 'a', null, false], ['fillText', 'b', 'rtl', true], ['strokeText', 'c', 'rtl', true], ['measureText', 'd', 'rtl', true]])
    expect(el.isConnected).toBe(false)
    expect(el.getAttribute('dir')).toBe(null)
    // the hidden box stays, empty
    expect(body.kids.map((k) => [k.tag, k.style.cssText, k.kids.length])).toEqual([['div', 'display:none', 0]])
    // a canvas in the page stays where it is, and keeps its own dir
    body.appendChild(el)
    el.setAttribute('dir', 'ltr')
    ctx.fillText('e', 0, 0)
    expect(calls.at(-1)).toEqual(['fillText', 'e', 'rtl', true])
    expect([el.parent === body, el.getAttribute('dir')]).toEqual([true, 'ltr'])
  })

  it('actualBoundingBox*: the ink of the text drawn again in the same face, direction, alignment and baseline', () => {
    const { C, calls, canvas, fontsLoaded } = chrome74({ up: 12, down: 5, before: 30, after: 0 })
    const ctx = canvas().ctx as InstanceType<typeof C> & { direction: string }
    ctx.font = '400 20px X'
    ctx.direction = 'rtl'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    const m = ctx.measureText('نص') as unknown as Record<string, number>
    const before = calls.length
    expect(m.width).toBe(40)
    expect(calls.length).toBe(before)
    // measured only when asked
    expect([m.actualBoundingBoxAscent, m.actualBoundingBoxDescent, m.actualBoundingBoxLeft, m.actualBoundingBoxRight]).toEqual([12, 5, 30, 0])
    const drawn = calls.slice(before).filter((c) => c[0] === 'fillText')
    expect(drawn).toEqual([['fillText', 'نص', 'rtl', true]])
    // the same text in the same face measured once, again after a face loads
    const inks = () => calls.filter((c) => c[0] === 'fillText').length
    const n = inks()
    expect((ctx.measureText('نص') as unknown as Record<string, number>).actualBoundingBoxAscent).toBe(12)
    expect(inks()).toBe(n)
    ctx.textBaseline = 'alphabetic'
    expect((ctx.measureText('نص') as unknown as Record<string, number>).actualBoundingBoxDescent).toBe(5)
    expect(inks()).toBe(n + 1)
    fontsLoaded()
    expect((ctx.measureText('نص') as unknown as Record<string, number>).actualBoundingBoxDescent).toBe(5)
    expect(inks()).toBe(n + 2)
    const none = chrome74({ up: 0, down: 0, before: 0, after: 0 })
    expect((none.canvas().ctx as InstanceType<typeof C>).measureText(' ')).toMatchObject({ actualBoundingBoxAscent: 0, actualBoundingBoxDescent: 0 })
  })

  it('a current web view keeps its own canvas', () => {
    const native = { roundRect() {}, direction: 'ltr', measureText() {} }
    class TextMetrics {
      get actualBoundingBoxAscent() {
        return 1
      }
    }
    function C() {}
    C.prototype = native
    const keep = { ...Object.getOwnPropertyDescriptors(native) }
    vm.runInNewContext(POLYFILLS, { Intl, CanvasRenderingContext2D: C, TextMetrics, document: {} })
    expect(Object.getOwnPropertyDescriptors(native)).toEqual(keep)
  })
})
