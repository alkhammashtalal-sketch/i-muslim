// The Android app's CSS for Android 10's built-in web view, WebView 74 (add-on 0072-add122 §5), as pure functions:
// vite.config.ts runs them on the Android build's CSS files after Vite has minified them (lightningcss, cssTarget
// chrome74, which already lowers what it can), and worker/test/android-webview74.test.ts checks them. The iPhone's build
// and the web build never call this.
//
// What Chrome 74 still lacks after lightningcss, and what is done here:
//  - Selectors newer than Chrome 74 (:is(), :where(), :has(), :focus-visible, …) make it drop the whole rule, with the
//    other selectors of its list. Such a rule is followed by a copy for Chrome 74 alone (@supports not (color: revert),
//    true below Chrome 84) holding its selectors that Chrome 74 reads: :is(a,b) of simple parts written out as two
//    selectors, and :not(:is(a,b)) as :not(a):not(b) (lightningcss writes the inline-start/end sides that way).
//  - min(), max() and clamp() (Chrome 79), the dvh/svh/lvh units (108) and inset (87) make it drop a declaration: each
//    such declaration gets a plain one before it (a modern web view keeps the last one it reads, the original).
//    A plain one before it is not enough where the value holds a var() or an env() besides, or is a custom property's: such
//    a value is taken unread, the last one kept, and it is no value at all when it is used (css-variables-1: «invalid at
//    computed-value time»). On Android 10 the home's top was 0 high and the reciter's bar under the screen's foot
//    (27 December 2026). Such a rule is followed by a copy for the web views without the function or the unit alone: the
//    rule's own plain value where it wrote one, else the one made here; a custom property's is the size it comes to on a
//    small phone (px360).
//  - overflow: clip (Chrome 90), alone or with the other side's value, was hidden before it in the sources and is lost when the
//    two are written as one: `hidden` before it. overflow-x: clip by itself stays as it is (hidden would make a scroller of it).
//  - margin-inline, padding-inline and border-block in one (Chrome 87), where lightningcss leaves them for the var() they
//    hold: their two sides before them.
//  - gap in a flex box (Chrome 84) does nothing there, and aspect-ratio (Chrome 88) is unknown: the rule gets a custom
//    property Chrome 74 keeps, --gap74 or --ar74 (the ratio and the side to set), and
//    web/src/native/android/webview74-polyfills.js spaces or sizes the elements it matches.
//  - overflow-wrap: anywhere (Chrome 80) is dropped, and a long word runs out of its box: break-word before it, unless
//    the rule says `word-break` or a plain value itself.
//  - color-mix() (111) of two colours stands as the one that weighs more; a tint over transparent and container units
//    (105) have no plain equivalent, so those declarations stay as they are.

/** What a modern web view's own style sheet gives a dialog opened with showModal() and Chrome 74's does not: a fixed box
 *  over the whole page (Chrome 74 keeps it absolute and puts it where the page was scrolled, so a sheet at the bottom
 *  opened halfway down the screen). Only for Chrome 74, and as a type selector at the head of the app's style sheet, so
 *  every rule of the app's own on a dialog still wins. */
export const UA74 = '@supports not (color:revert){dialog{position:fixed;top:0;bottom:0}}'

/** The lessons take off what the app's own classes give theirs with `all: revert` (Chrome 84): on Chrome 74 the app's gold edge stood round
 *  a lesson's card, and its inner line in every button (27 December 2026). Over the app's class, under the lesson's own rule (its
 *  id); at the head of a lesson's own style sheet. Under the ids where the app's rule is stronger («حبر»'s inner line of a button), and
 *  for .column, the step bar whose two buttons do not fit side by side (stepper-fit.js) and the app's whole page: it filled a screen. */
const lessons = (cls: string) => ['prayer', 'wudu', 'hajj'].map((l) => `#lsn-${l} ${cls}`).join(',')
export const LESSON74 =
  '@supports not (color:revert){.lsn-frame .card{border:0;display:block}.lsn-frame .btn{justify-content:flex-start}.lsn-frame .listen,.lsn-frame .tool{flex-direction:row}' +
  '.lsn-frame .badge{display:inline;padding:0;border:0;font-size:inherit;font-weight:inherit;color:inherit}' +
  '.lsn-frame .ref{font:inherit}.lsn-frame .translit{font:inherit;color:inherit;direction:inherit;text-align:inherit}' +
  `${lessons('.btn')}{box-shadow:none}${lessons('.column')}{width:auto;max-width:none;height:auto;padding:0;background:none}}`

/** Chrome 74's own copy of a rule: a web view of Chrome 84 or newer skips it (`revert` arrived in Chrome 84). */
export const GATE = '@supports not (color:revert)'

type Node =
  | { kind: 'rule'; prelude: string; body: string }
  | { kind: 'group'; prelude: string; children: Node[] }
  | { kind: 'block'; prelude: string; body: string }
  | { kind: 'stmt'; text: string }

// At-rules whose block holds rules (the others, @font-face, @keyframes, @property…, are left whole).
const GROUPS = new Set(['media', 'supports', 'container', 'layer', 'document', 'scope', 'starting-style'])

/** The index of the bracket that closes the one at `open` (quotes and nested brackets skipped). */
function closing(s: string, open: number): number {
  const pair: Record<string, string> = { '(': ')', '[': ']', '{': '}' }
  const stack: string[] = []
  for (let i = open; i < s.length; i++) {
    const c = s[i]
    if (c === '"' || c === "'") {
      i = endOfString(s, i)
      continue
    }
    if (c === '\\') {
      i++
      continue
    }
    if (pair[c]) stack.push(pair[c])
    else if (c === stack[stack.length - 1]) {
      stack.pop()
      if (!stack.length) return i
    }
  }
  throw new Error(`android-css74: no closing bracket for ${s.slice(open, open + 40)}`)
}

function endOfString(s: string, start: number): number {
  for (let i = start + 1; i < s.length; i++) {
    if (s[i] === '\\') i++
    else if (s[i] === s[start]) return i
  }
  throw new Error('android-css74: an unclosed string')
}

/** `s` split at each `sep` outside quotes and brackets. */
export function splitTop(s: string, sep: string): string[] {
  const out: string[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '"' || c === "'") i = endOfString(s, i)
    else if (c === '\\') i++
    else if (c === '(' || c === '[' || c === '{') depth++
    else if (c === ')' || c === ']' || c === '}') depth--
    else if (c === sep && depth === 0) {
      out.push(s.slice(from, i))
      from = i + 1
    }
  }
  out.push(s.slice(from))
  return out
}

/** A stylesheet as rules and at-rules; `print(parse(css)) === css`. */
export function parse(css: string): Node[] {
  const nodes: Node[] = []
  let i = 0
  while (i < css.length) {
    let j = i
    let found = -1
    for (; j < css.length; j++) {
      const c = css[j]
      if (c === '"' || c === "'") j = endOfString(css, j)
      else if (c === '\\') j++
      else if (c === '(' || c === '[') j = closing(css, j)
      else if (c === '{' || c === ';') {
        found = j
        break
      }
    }
    if (found < 0) {
      if (css.slice(i).trim()) nodes.push({ kind: 'stmt', text: css.slice(i) })
      break
    }
    const prelude = css.slice(i, found)
    if (css[found] === ';') {
      nodes.push({ kind: 'stmt', text: css.slice(i, found + 1) })
      i = found + 1
      continue
    }
    const end = closing(css, found)
    const inner = css.slice(found + 1, end)
    const at = /^\s*@([\w-]+)/.exec(prelude)
    if (!at) nodes.push({ kind: 'rule', prelude, body: inner })
    else if (GROUPS.has(at[1].toLowerCase())) nodes.push({ kind: 'group', prelude, children: parse(inner) })
    else nodes.push({ kind: 'block', prelude, body: inner })
    i = end + 1
  }
  return nodes
}

export function print(nodes: Node[]): string {
  return nodes
    .map((n) => (n.kind === 'stmt' ? n.text : n.kind === 'group' ? `${n.prelude}{${print(n.children)}}` : `${n.prelude}{${n.body}}`))
    .join('')
}

// ---- selectors ----

// Pseudo-classes and pseudo-elements Chrome 74 does not know: a selector list holding one is dropped whole.
const NEW_PSEUDO =
  /:(?:is|where|has|dir|focus-visible|modal|user-valid|user-invalid|autofill|popover-open|open|closed|state|picture-in-picture|playing|paused|has-slotted|target-current)(?![\w-])|:nth-(?:last-)?child\([^)]*\bof\b|::(?:marker|file-selector-button|target-text|highlight|spelling-error|grammar-error|view-transition[\w-]*|details-content|picker)(?![\w-])/
// One simple selector: what :not() takes in Chrome 74.
const SIMPLE = /^(?:\*|[a-zA-Z][\w-]*|\.[\w-]+|#[\w-]+|\[[^\]]*\]|::?[\w-]+(?:\([^()]*\))?)$/
// A compound selector (no combinator): what can stand in place of :is(…).
const COMPOUND = /^[^\s>+~]+$/

/** Chrome 74 reads this selector. */
export function reads74(sel: string): boolean {
  if (NEW_PSEUDO.test(sel)) return false
  for (let i = sel.indexOf(':not('); i >= 0; i = sel.indexOf(':not(', i + 1)) {
    const end = closing(sel, i + 4)
    if (!SIMPLE.test(sel.slice(i + 5, end).trim())) return false
  }
  return true
}

// (four links by the twenty-one languages written from the right are 84: the arrow of a source's link in G1)
const MAX_SPLIT = 128

/** The selector as Chrome 74 can read it: :is()/:-webkit-any() of compound parts written out, :not() of a list as
 *  :not() of each. The list may still hold selectors Chrome 74 cannot read (reads74 sorts them out). */
export function rewriteSelector(sel: string): string[] {
  // :not(:is(a,b)), :not(:-webkit-any(a,b)) and :not(a,b) → :not(a):not(b)
  for (let i = sel.indexOf(':not('); i >= 0; i = sel.indexOf(':not(', i + 1)) {
    const end = closing(sel, i + 4)
    let inner = sel.slice(i + 5, end).trim()
    const wrapped = /^:(?:is|-webkit-any)\(/.exec(inner)
    if (wrapped && closing(inner, wrapped[0].length - 1) === inner.length - 1) inner = inner.slice(wrapped[0].length, -1)
    const parts = splitTop(inner, ',').map((p) => p.trim())
    if ((parts.length > 1 || wrapped) && parts.every((p) => SIMPLE.test(p))) {
      return rewriteSelector(sel.slice(0, i) + parts.map((p) => `:not(${p})`).join('') + sel.slice(end + 1))
    }
  }
  // :is(a,b) → a, b (only of compound parts, where the meaning is the same)
  // (not one right inside :not(), where writing it out would turn "neither" into "either")
  const m = [...sel.matchAll(/:is\(/g)].find((x) => !sel.slice(0, x.index).endsWith(':not('))
  if (m) {
    const end = closing(sel, m.index + 3)
    const parts = splitTop(sel.slice(m.index + 4, end), ',').map((p) => p.trim())
    // A part of several compounds (`.b .c`) is the same written out where :is() begins the selector, and nearly so where a space
    // stands before it: `.a :is(.b .c)` is a .c in an .a and in a .b, written `.a .b .c`, or `.a .c` where the .b is the .a itself. (With such a
    // part the whole rule was lost on Chrome 74: the reader's choice of the mushaf's font did nothing on Android 10, 27 December 2026.)
    const before = sel.slice(0, m.index)
    const outer = splitWords(before)
    const written = parts.map((p) => {
      if (COMPOUND.test(p)) return p
      if (before && !/[^\s>+~]\s$/.test(before)) return undefined
      const [first, ...rest] = splitWords(p)
      return outer.includes(first) && !/^[>+~]/.test(rest[0]) ? rest.join(' ') : p
    })
    if (written.every((p) => p !== undefined) && parts.length <= MAX_SPLIT) {
      const out = written.flatMap((p) => rewriteSelector(before + p + sel.slice(end + 1)))
      if (out.length <= MAX_SPLIT) return out
    }
  }
  return [sel]
}

// ---- declarations ----

type Decl = { prop: string; value: string; important: boolean }

export function parseDecls(body: string): Decl[] {
  const out: Decl[] = []
  for (const raw of splitTop(body, ';')) {
    const colon = raw.indexOf(':')
    if (colon < 0 || !raw.trim()) continue
    const prop = raw.slice(0, colon).trim()
    let value = raw.slice(colon + 1).trim()
    const important = /!\s*important$/i.test(value)
    if (important) value = value.replace(/\s*!\s*important$/i, '')
    out.push({ prop, value, important })
  }
  return out
}

const printDecl = (d: Decl) => `${d.prop}:${d.value}${d.important ? '!important' : ''}`

const UNREADABLE = /(?:^|[^\w-])(?:min|max|clamp|color-mix|env)\(|\d(?:cq(?:i|w|h|b|min|max)|[dsl]v(?:h|w|i|b|min|max))\b/
const NEW_UNITS = /\d(?:cq(?:i|w|h|b|min|max)|[dsl]v(?:h|w|i|b|min|max))\b/
const FIXED = /^-?[\d.]+(?:px|rem|em)$/
const VIEWPORT = /\d(?:vw|vh|vmin|vmax)\b/

/** What each unit comes to on a phone this wide and high, in px. A percentage is of a box as wide as the page between its
 *  margins (12 parts of the 100 are theirs), an em of the page's text. */
const phone = (w: number, h: number): Record<string, number> => ({ '': 1, px: 1, rem: 16, em: 16, vw: w / 100, vh: h / 100, vmin: Math.min(w, h) / 100, vmax: Math.max(w, h) / 100, '%': (w * 0.88) / 100 })
/** The phones a value is worked out on: the narrow one, and the one most are. */
export const PHONES = [phone(360, 640), phone(412, 843)]
/** A phone on its side, and a tablet: only where nothing in the value is told by the height (WIDE_AT). */
const WIDE = [phone(720, 360), phone(900, 1280)]
const WIDE_AT = '@media (min-width:600px)'

export type On = { prop?: string; phones?: Record<string, number>[]; vars?: Record<string, string>; limit?: string }

/** The argument of min()/max()/clamp() that stands for it in Chrome 74 (it reads none of the three): the one that comes
 *  nearest to what the function gives on both phones, a fixed size before one that grows with the screen where they come as
 *  near. (Until 27 December 2026 it was told by its unit alone: every clamp(), which lightningcss writes as max(a, min(b, c)),
 *  stood at its floor, and a title held to 1.75rem was as large as its share of the screen.) Where an argument cannot be
 *  worked out (a var() of another rule, a container's unit): for max() the fixed floor, for min() a viewport width, else a
 *  fixed size, for clamp() the preferred value. Never an argument Chrome 74 cannot read either; env() of the bars is 0
 *  there: the page is kept between them. */
function pick(fn: string, args: string[], on: On): string {
  // the other of the two is the rule's own limit (`width: min(100%, 560px); max-width: 100%`): this one is the size
  if (fn === 'min' && args.length === 2 && on.limit && args.includes(on.limit)) return args[args[0] === on.limit ? 1 : 0]
  // A share of a height is not known here, nor is one of a grid's own width, where the size beside it is what gives fewer columns when
  // the words are large (`minmax(max(4.6rem, 22%), 1fr)`: 22% was four of them at any size).
  const tall = /height|top|bottom|^row-gap$|block|^grid/.test(on.prop ?? '')
  const sizes = (on.phones ?? PHONES).map((p) => (tall ? { ...p, '%': NaN } : p))
  const worth = args.map((a) => sizes.map((p) => lengthOn(a, p, on.vars) ?? NaN))
  if (worth.flat().every(Number.isFinite) && (fn !== 'clamp' || args.length === 3)) {
    const true_ = sizes.map((_, k) => {
      const n = worth.map((w) => w[k])
      return fn === 'min' ? Math.min(...n) : fn === 'max' ? Math.max(...n) : Math.max(n[0], Math.min(n[1], n[2]))
    })
    const off = worth.map((w) => Math.max(...w.map((n, k) => Math.abs(n - true_[k]))))
    const best = Math.min(...off)
    const near = args.filter((_, k) => off[k] <= best + 0.01)
    return (near.find((a) => FIXED.test(a)) ?? near[0]).replace(/(^|[^\w-])env\((?:[^()]|\([^()]*\))*\)/g, '$10px')
  }
  const ok = args.filter((a) => !NEW_UNITS.test(a) && !/env\(/.test(a))
  const pool = ok.length ? ok : args
  if (fn === 'clamp') return pool.includes(args[1]) ? args[1] : pool[0]
  // (a fixed size may stand inside another of them: `min(100%, max(8.4rem, 50% - 4px))`)
  const fixed = () => pool.find((a) => FIXED.test(a)) ?? pool.map((a) => plainValue(a, on)).find((a) => FIXED.test(a))
  if (fn === 'max') return fixed() ?? pool[0]
  return pool.find((a) => VIEWPORT.test(a)) ?? fixed() ?? pool[0]
}

const isCall = (v: string, names: RegExp) => names.test(v) && closing(v, v.indexOf('(')) === v.length - 1
const asTerm = (v: string) => (/\s[-+*/]\s|^[^(]*[*/]/.test(v) && !isCall(v, /^(?:calc|min|max|clamp)\(/) ? `calc(${v})` : v)

/** The value with every min()/max()/clamp() replaced by one of its arguments, color-mix() of two colours by the one
 *  that weighs more, and dvh/svh/lvh by vh. */
export function plainValue(value: string, on: On = {}): string {
  let v = value
  for (let guard = 0; guard < 50; guard++) {
    const m = /(^|[^\w-])(min|max|clamp)\(/.exec(v)
    if (!m) break
    const open = m.index + m[1].length + m[2].length
    const end = closing(v, open)
    const args = splitTop(v.slice(open + 1, end), ',').map((a) => a.trim())
    v = v.slice(0, open - m[2].length) + asTerm(pick(m[2], args, on)) + v.slice(end + 1)
  }
  // color-mix(in srgb, A p%, B) of two colours: the one that weighs more (a tint over transparent has no plain
  // equivalent and stays as it is).
  for (let from = 0; ; ) {
    const m = /(^|[^\w-])color-mix\(/.exec(v.slice(from))
    if (!m) break
    const start = from + m.index + m[1].length
    const open = start + 'color-mix'.length
    const end = closing(v, open)
    const [, a = '', b = ''] = splitTop(v.slice(open + 1, end), ',').map((x) => x.trim())
    const weight = (c: string) => /\s([\d.]+)%$/.exec(c)
    const [wa, wb] = [weight(a), weight(b)]
    const pa = wa ? Number(wa[1]) : wb ? 100 - Number(wb[1]) : 50
    const colour = (c: string) => c.replace(/\s[\d.]+%$/, '')
    if (!a || !b || /transparent/.test(a + b)) {
      from = end + 1
      continue
    }
    const pick = colour(pa >= 50 ? a : b)
    v = v.slice(0, start) + pick + v.slice(end + 1)
    from = start + pick.length
  }
  return v.replace(/(\d)[dsl]v(h|w)\b/g, '$1v$2')
}

/** A phone of 360 × 640: what a length comes to there is written out for a custom property, where no fallback can stand
 *  before the value itself. A viewport unit chosen instead would grow with the screen past what the min() held it to. */
const UNIT: Record<string, number> = { '': 1, px: 1, rem: 16, vw: 3.6, vh: 6.4, vmin: 3.6, vmax: 6.4 }

/** One length (a number with its unit, calc(), min(), max(), clamp()) in px on that phone; the bars' env() is 0 there (the page
 *  is kept between them). Nothing for what cannot be told: a var(), a percentage, a keyword, two lengths. */
export const px360 = (value: string): number | undefined => lengthOn(value, UNIT)

/** Its own * and / between spaces, as splitWords reads them (minified, `calc((20px - 1rem)*9)` has none). */
function spaced(v: string): string {
  let out = ''
  let depth = 0
  for (const c of v) {
    if (c === '(') depth++
    if (c === ')') depth--
    out += depth === 0 && (c === '*' || c === '/') ? ` ${c} ` : c
  }
  return out
}

/** The same on any phone, by what its units come to; `vars` the variables the same rule gives. */
export function lengthOn(value: string, unit: Record<string, number>, vars: Record<string, string> = {}): number | undefined {
  const v = value.trim()
  const px = (x: string) => lengthOn(x, unit, vars)
  const given = /^var\(\s*(--[\w-]+)\s*\)$/.exec(v)
  if (given) return given[1] in vars && !vars[given[1]].includes(given[1]) ? px(vars[given[1]]) : undefined
  const fn = /^(calc|min|max|clamp|env)?\(/.exec(v)
  if (fn && closing(v, fn[0].length - 1) === v.length - 1) {
    if (fn[1] === 'env') return 0
    const args = splitTop(v.slice(fn[0].length, -1), ',').map(px)
    if (!args.length || args.some((a) => a === undefined)) return undefined
    const n = args as number[]
    if (fn[1] === 'min') return Math.min(...n)
    if (fn[1] === 'max') return Math.max(...n)
    if (fn[1] === 'clamp') return n.length === 3 ? Math.max(n[0], Math.min(n[1], n[2])) : undefined
    return n.length === 1 ? n[0] : undefined
  }
  const words = splitWords(spaced(v))
  if (words.length > 1) {
    if (words.length % 2 === 0) return undefined
    // * and / first, then + and -, from the left
    const n = words.filter((_, i) => i % 2 === 0).map(px)
    const op = words.filter((_, i) => i % 2 === 1)
    if (n.some((x) => x === undefined) || op.some((o) => !/^[-+*/]$/.test(o))) return undefined
    const sum = [n[0]!]
    op.forEach((o, i) => {
      const x = n[i + 1]!
      if (o === '*') sum.push(sum.pop()! * x)
      else if (o === '/') sum.push(sum.pop()! / x)
      else sum.push(o === '-' ? -x : x)
    })
    return sum.reduce((a, b) => a + b, 0)
  }
  const one = /^([-+]?(?:\d+\.?\d*|\.\d+))([a-z]*|%)$/.exec(v.replace(/^(.*\d)[dsl]v([hw])$/, '$1v$2'))
  return one && one[2] in unit ? Number(one[1]) * unit[one[2]] : undefined
}

/** The gate that is true only in a web view without one of the functions or units the value holds; none where it holds none. */
export function gateFor(value: string): string | undefined {
  const needs = [
    /(?:^|[^\w-])(?:min|max|clamp)\(/.test(value) && '(top:max(1px,2px))',
    /\d[dsl]v(?:h|w|i|b|min|max)\b/.test(value) && '(top:1dvh)',
    /\dcq(?:i|w|h|b|min|max)\b/.test(value) && '(top:1cqi)',
    /(?:^|[^\w-])color-mix\(/.test(value) && '(color:color-mix(in srgb,red,blue))',
  ].filter((x): x is string => !!x)
  return needs.length ? `@supports not (${needs.length > 1 ? needs.join(' and ') : needs[0].slice(1, -1)})` : undefined
}
/** Read by a web view 74 whatever it is given: env() it knows. */
const reads = (v: string) => !UNREADABLE.test(v.replace(/env\(/g, '('))

/** What such a web view is given for a custom property that holds one. */
export function customPlain(value: string): { gate: string; value: string } | undefined {
  const gate = gateFor(value)
  if (!gate) return undefined
  // a bare number is worked out only where a length holds it
  const px = /\d(?:px|rem|vmin|vmax|[dsl]?v[hw])/.test(value) ? px360(value) : undefined
  const plain = px === undefined ? plainValue(value) : `${+px.toFixed(2)}px`
  return plain !== value && reads(plain) ? { gate, value: plain } : undefined
}

/** The properties a web view 74 does not know at all: whatever they hold is dropped, and what stands before them holds. */
const UNKNOWN = /^(?:inset(?:-(?:inline|block)(?:-start|-end)?)?|(?:margin|padding|border)-(?:inline|block)|aspect-ratio|translate|scale|rotate)$/

/** The limit the rule itself gives its width or height. */
const limitOf = (d: Decl, decls: Decl[]) => (/^(?:width|height)$/.test(d.prop) ? decls.find((o) => o.prop === `max-${d.prop}` && reads(o.value))?.value : undefined)
const varsOf = (decls: Decl[]) => Object.fromEntries(decls.filter((d) => d.prop.startsWith('--')).map((d) => [d.prop, d.value]))

/** A width or a height that is one of two sizes, whole: `width: min(100%, 22rem)` is 22rem wide and `max-width: 100%`; with
 *  a max() the other is the least, and a clamp() has both. The size itself is the one plainDecls or takenUnread gives; here
 *  is what holds it, for the old web views alone (a sura's name over its ayah stood 36 px out of its frame). */
export function heldTo(d: Decl, decls: Decl[]): { gate: string; decls: Decl[] } | undefined {
  if (!/^(?:width|height)$/.test(d.prop) || !isCall(d.value, /^(?:min|max|clamp)\(/)) return undefined
  const at = decls.indexOf(d)
  if (decls.some((o, k) => o.prop === d.prop && o !== d && (k > at || reads(o.value)))) return undefined
  const on = { prop: d.prop, vars: varsOf(decls) }
  const plain = (a: string) => plainValue(asTerm(a), on)
  const parts = (v: string) => splitTop(v.slice(v.indexOf('(') + 1, -1), ',').map((a) => a.trim())
  const inner = (v: string) => isCall(v, /^min\(/)
  const args = parts(d.value)
  // max(a, min(b, c)) is the clamp() lightningcss wrote: a at the least, and of the other two one held to the other
  const max = d.value.startsWith('max(')
  const three = d.value.startsWith('clamp(') ? args : max && args.length === 2 && args.some(inner) ? [args.find((a) => !inner(a)) ?? '', ...parts(args.find(inner)!)] : undefined
  if (three ? three.length !== 3 || three.some((a) => !a) : args.length !== 2) return undefined
  const [a, b] = three ? three.slice(1) : args
  const one = three ? plain(`min(${a},${b})`) : plain(d.value)
  const other = plain(a) === one ? plain(b) : plain(a)
  const wants = three ? [[d.prop, one], [`min-${d.prop}`, plain(three[0])], [`max-${d.prop}`, other]] : [[`${max ? 'min' : 'max'}-${d.prop}`, other]]
  if (wants.some(([p, v]) => !reads(v) || (p !== d.prop && decls.some((o) => o.prop === p)))) return undefined
  const out = wants.map(([prop, value]) => ({ prop, value, important: d.important }))
  const gate = gateFor(d.value)
  return out.length && gate ? { gate, decls: out } : undefined
}

/** The same for any other declaration that holds one beside a var() or an env() (see the head of this file): the rule's own
 *  plain value where it stands before it, else the one made here. `none` where nothing plain can stand for it. */
export function takenUnread(d: Decl, decls: Decl[]): { gate: string; decls: Decl[] } | 'none' | undefined {
  if (d.prop.startsWith('--') || UNKNOWN.test(d.prop) || !/(?:^|[^\w-])(?:var|env)\(/.test(d.value)) return undefined
  const gate = gateFor(d.value)
  // one after it that is read, or that has its own copy, is the one that holds
  if (!gate || decls.slice(decls.indexOf(d) + 1).some((o) => o.prop === d.prop && o.important === d.important)) return undefined
  const own = decls.slice(0, decls.indexOf(d)).filter((o) => o.prop === d.prop && o.important === d.important && reads(o.value))
  // a colour of two mixed is the page's own, by night too; the rule's own is the day's alone (plainDecls says the same)
  const made = plainValue(d.value, { prop: d.prop, vars: varsOf(decls) })
  const plain = own.length && !(/color-mix\(/.test(d.value) && reads(made)) ? own[own.length - 1].value : made
  if (!reads(plain)) return 'none'
  return { gate, decls: [{ ...d, value: plain }] }
}

/** `s` split at its whitespace outside quotes and brackets, empty parts dropped: the words of a value, with a
 *  calc(12px + env(…)) kept whole however deep its brackets go. */
export function splitWords(s: string): string[] {
  const out: string[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '"' || c === "'") i = endOfString(s, i)
    else if (c === '\\') i++
    else if (c === '(' || c === '[' || c === '{') depth++
    else if (c === ')' || c === ']' || c === '}') depth--
    else if (depth === 0 && /\s/.test(c)) {
      if (i > from) out.push(s.slice(from, i))
      from = i + 1
    }
  }
  if (s.length > from) out.push(s.slice(from))
  return out
}

/** inset: as top/right/bottom/left (one to four words, each kept whole: add-on 0072-add141 §1, where a split at the
 *  spaces inside calc(12px + env(…)) left a bracket open and Chrome 74 dropped every rule after it). */
export function insetLonghands(value: string): Decl[] {
  const p = splitWords(value.trim())
  if (p.length < 1 || p.length > 4) return []
  const [t, r = t, b = t, l = r] = p
  return [
    { prop: 'top', value: t, important: false },
    { prop: 'right', value: r, important: false },
    { prop: 'bottom', value: b, important: false },
    { prop: 'left', value: l, important: false },
  ]
}

/** On a screen 600 px wide or more, where another of the sizes is the nearest (the ask card's sides: a share of a phone's
 *  width, and 40 px at the most). */
export function onWide(d: Decl, decls: Decl[]): { gate: string; decls: Decl[] } | undefined {
  if (d.prop.startsWith('--') || UNKNOWN.test(d.prop) || !/(?:^|[^\w-])(?:min|max|clamp)\(/.test(d.value) || /%|\d(?:[dsl]?v(?:h|min|max)|cq\w+)\b/.test(d.value)) return undefined
  const at = decls.indexOf(d)
  if (heldTo(d, decls) || decls.some((o, k) => o.prop === d.prop && o !== d && (k > at || reads(o.value)))) return undefined
  const on = { prop: d.prop, vars: varsOf(decls) }
  const wide = plainValue(d.value, { ...on, phones: WIDE })
  const gate = gateFor(d.value)
  return gate && reads(wide) && wide !== plainValue(d.value, on) ? { gate, decls: [{ ...d, value: wide }] } : undefined
}

/** The declarations with a plain one before each Chrome 74 would drop and has a plain equivalent for, and the
 *  aspect-ratio as --ar74 ("<width/height> height|width": the side web/src/native/android/webview74-polyfills.js sets),
 *  and --gap74 on a rule with a gap (the polyfill spaces the flex boxes it matches). Where the rule has a plain size of its
 *  own before it, that one stands: it was written for these web views, and the one made here would win over it. A colour's
 *  is the day's alone (#f3ebd9 under an ayah being recited); the one made here is the page's own, by night too. */
export function plainDecls(decls: Decl[]): Decl[] {
  const out: Decl[] = []
  if (decls.some((d) => /^(gap|row-gap|column-gap)$/.test(d.prop) && d.value !== 'normal')) out.push({ prop: '--gap74', value: '1', important: false })
  const has = (p: string) => decls.some((d) => d.prop === p && d.value !== 'auto')
  const own = (d: Decl) => !/color-mix\(/.test(d.value) && decls.slice(0, decls.indexOf(d)).some((o) => o.prop === d.prop && o.important === d.important && !UNREADABLE.test(o.value))
  for (const d of decls) {
    if (d.prop.startsWith('--')) {
      out.push(d)
      continue
    }
    if (d.prop === 'inset') {
      const plain = plainValue(d.value)
      out.push(...insetLonghands(plain).map((x) => ({ ...x, important: d.important })))
    } else if (d.prop === 'aspect-ratio') {
      const nums = /([\d.]+)\s*(?:\/\s*([\d.]+))?/.exec(d.value.replace(/\bauto\b/, ''))
      if (nums) {
        const ratio = Number(nums[1]) / Number(nums[2] ?? 1)
        const side = has('height') && !has('width') ? 'width' : 'height'
        if (Number.isFinite(ratio) && ratio > 0) out.push({ prop: '--ar74', value: `${+ratio.toFixed(6)} ${side}`, important: false })
      }
    } else if (d.prop === 'overflow' && /\bclip\b/.test(d.value)) {
      out.push({ ...d, value: /^clip (auto|scroll|hidden)$/.test(d.value) ? d.value.replace('clip', 'hidden') : 'hidden' })
    } else if (/^(margin|padding)-inline$|^border-block$/.test(d.prop)) {
      const words = splitWords(plainValue(d.value))
      if (d.prop === 'border-block') out.push({ ...d, prop: 'border-top', value: plainValue(d.value) }, { ...d, prop: 'border-bottom', value: plainValue(d.value) })
      else if (words.length === 1 || words.length === 2) out.push({ ...d, prop: `${d.prop}-start`, value: words[0] }, { ...d, prop: `${d.prop}-end`, value: words[1] ?? words[0] })
    } else if (d.prop === 'overflow-wrap' && d.value === 'anywhere') {
      if (!decls.some((o) => o.prop === 'word-break' || (o !== d && o.prop === 'overflow-wrap'))) out.push({ ...d, value: 'break-word' })
    } else if (UNREADABLE.test(d.value) && !own(d)) {
      const plain = plainValue(d.value, { prop: d.prop, vars: varsOf(decls), limit: limitOf(d, decls) })
      if (plain !== d.value && !UNREADABLE.test(plain)) out.push({ ...d, value: plain })
    }
    out.push(d)
  }
  return out
}

// ---- the stylesheet ----

function rewrite(nodes: Node[]): Node[] {
  const out: Node[] = []
  for (const n of nodes) {
    if (n.kind === 'group') {
      out.push({ ...n, children: rewrite(n.children) })
      continue
    }
    if (n.kind !== 'rule') {
      out.push(n)
      continue
    }
    const decls = parseDecls(n.body)
    const plain = plainDecls(decls)
    const body = plain.map(printDecl).join(';')
    const changed = plain.length !== decls.length || plain.some((d, i) => d !== decls[i])
    const selectors = splitTop(n.prelude, ',').map((s) => s.trim())
    const all = selectors.every(reads74)
    const for74 = all ? selectors : selectors.flatMap(rewriteSelector).filter(reads74)
    if (all) out.push(changed ? { kind: 'rule', prelude: n.prelude, body } : n)
    else {
      out.push(n)
      if (for74.length) out.push({ kind: 'group', prelude: GATE, children: [{ kind: 'rule', prelude: for74.join(','), body }] })
    }
    // A <summary> that is no list item has no marker (Chrome 89); Chrome 74 draws its triangle whatever its display.
    const bare = decls.some((d) => d.prop === 'display' && !/list-item|none/.test(d.value)) ? for74.filter((s) => /(?:^|[\s>+~])summary$/.test(s)) : []
    if (bare.length) out.push({ kind: 'group', prelude: GATE, children: [{ kind: 'rule', prelude: bare.map((s) => `${s}::-webkit-details-marker`).join(','), body: 'display:none' }] })
    for (const d of decls) {
      if (!for74.length) break
      const c = d.prop.startsWith('--') ? customPlain(d.value) : undefined
      const u = takenUnread(d, decls)
      const copies = [c ? { gate: c.gate, decls: [{ ...d, value: c.value }] } : u !== 'none' ? u : undefined, heldTo(d, decls)]
      const own = (ds: Decl[]): Node => ({ kind: 'rule', prelude: for74.join(','), body: ds.map(printDecl).join(';') })
      if (copies[0] && copies[1] && copies[0].gate === copies[1].gate) copies.splice(0, 2, { gate: copies[0].gate, decls: [...copies[0].decls.filter((o) => !copies[1]!.decls.some((x) => x.prop === o.prop)), ...copies[1].decls] })
      for (const copy of copies) if (copy) out.push({ kind: 'group', prelude: copy.gate, children: [own(copy.decls)] })
      const wide = onWide(d, decls)
      if (wide) out.push({ kind: 'group', prelude: wide.gate, children: [{ kind: 'group', prelude: WIDE_AT, children: [own(wide.decls)] }] })
    }
  }
  return out
}

/** The CSS file as WebView 74 needs it, unchanged for a modern web view (everything added is a fallback it overrides,
 *  or inside GATE). */
export function css74(css: string): string {
  return (/#lsn-[\w-]+ :where\([^{}]*\{\s*all:\s*revert/.test(css) ? LESSON74 : '') + print(joined(rewrite(parse(css))))
}

/** Groups of the same condition one after another, as one. */
function joined(nodes: Node[]): Node[] {
  const out: Node[] = []
  for (const n of nodes) {
    const last = out[out.length - 1]
    if (n.kind === 'group' && last?.kind === 'group' && last.prelude === n.prelude && n.prelude.startsWith('@supports not (')) out[out.length - 1] = { ...last, children: [...last.children, ...n.children] }
    else out.push(n)
  }
  return out.map((n) => (n.kind === 'group' ? { ...n, children: joined(n.children) } : n))
}
