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

const MAX_SPLIT = 64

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
    if (parts.every((p) => COMPOUND.test(p)) && parts.length <= MAX_SPLIT) {
      const out = parts.flatMap((p) => rewriteSelector(sel.slice(0, m.index) + p + sel.slice(end + 1)))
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

/** The argument of min()/max()/clamp() that stands for it in Chrome 74 (it reads none of the three): for max() the
 *  fixed floor (on a small phone the floor is what shows), for min() a viewport width (a small phone's), else a fixed
 *  size, for clamp() the preferred value. Never an argument Chrome 74 cannot read either (env() of the bars is 0 there:
 *  the page is kept between them). */
function pick(fn: string, args: string[]): string {
  const ok = args.filter((a) => !NEW_UNITS.test(a) && !/env\(/.test(a))
  const pool = ok.length ? ok : args
  if (fn === 'clamp') return pool.includes(args[1]) ? args[1] : pool[0]
  if (fn === 'max') return pool.find((a) => FIXED.test(a)) ?? pool[0]
  return pool.find((a) => VIEWPORT.test(a)) ?? pool.find((a) => FIXED.test(a)) ?? pool[0]
}

const asTerm = (v: string) => (/\s[-+*/]\s|^[^(]*[*/]/.test(v) && !/^calc\(/.test(v) ? `calc(${v})` : v)

/** The value with every min()/max()/clamp() replaced by one of its arguments, color-mix() of two colours by the one
 *  that weighs more, and dvh/svh/lvh by vh. */
export function plainValue(value: string): string {
  let v = value
  for (let guard = 0; guard < 50; guard++) {
    const m = /(^|[^\w-])(min|max|clamp)\(/.exec(v)
    if (!m) break
    const open = m.index + m[1].length + m[2].length
    const end = closing(v, open)
    const args = splitTop(v.slice(open + 1, end), ',').map((a) => a.trim())
    v = v.slice(0, open - m[2].length) + asTerm(pick(m[2], args)) + v.slice(end + 1)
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
export function px360(value: string): number | undefined {
  const v = value.trim()
  const fn = /^(calc|min|max|clamp|env)?\(/.exec(v)
  if (fn && closing(v, fn[0].length - 1) === v.length - 1) {
    if (fn[1] === 'env') return 0
    const args = splitTop(v.slice(fn[0].length, -1), ',').map(px360)
    if (!args.length || args.some((a) => a === undefined)) return undefined
    const n = args as number[]
    if (fn[1] === 'min') return Math.min(...n)
    if (fn[1] === 'max') return Math.max(...n)
    if (fn[1] === 'clamp') return n.length === 3 ? Math.max(n[0], Math.min(n[1], n[2])) : undefined
    return n.length === 1 ? n[0] : undefined
  }
  const words = splitWords(v)
  if (words.length > 1) {
    if (words.length % 2 === 0) return undefined
    // * and / first, then + and -, from the left
    const n = words.filter((_, i) => i % 2 === 0).map(px360)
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
  const one = /^([-+]?(?:\d+\.?\d*|\.\d+))([a-z]*)$/.exec(v.replace(/^(.*\d)[dsl]v([hw])$/, '$1v$2'))
  return one && one[2] in UNIT ? Number(one[1]) * UNIT[one[2]] : undefined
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

/** The same for any other declaration that holds one beside a var() or an env() (see the head of this file): the rule's own
 *  plain value where it stands before it, else the one made here. `none` where nothing plain can stand for it. */
export function takenUnread(d: Decl, decls: Decl[]): { gate: string; decls: Decl[] } | 'none' | undefined {
  if (d.prop.startsWith('--') || UNKNOWN.test(d.prop) || !/(?:^|[^\w-])(?:var|env)\(/.test(d.value)) return undefined
  const gate = gateFor(d.value)
  // one after it that is read, or that has its own copy, is the one that holds
  if (!gate || decls.slice(decls.indexOf(d) + 1).some((o) => o.prop === d.prop && o.important === d.important)) return undefined
  const own = decls.slice(0, decls.indexOf(d)).filter((o) => o.prop === d.prop && o.important === d.important && reads(o.value))
  // a colour of two mixed is the page's own, by night too; the rule's own is the day's alone (plainDecls says the same)
  const made = plainValue(d.value)
  const plain = own.length && !(/color-mix\(/.test(d.value) && reads(made)) ? own[own.length - 1].value : made
  if (!reads(plain)) return 'none'
  const out = [{ ...d, value: plain }]
  // as wide as its box at the most, where that was one of the two (plainDecls does the same)
  if (d.prop === 'width' && !own.length && /^min\(.*\b100%/.test(d.value) && !/%/.test(plain) && !decls.some((o) => o.prop === 'max-width')) out.push({ prop: 'max-width', value: '100%', important: d.important })
  return { gate, decls: out }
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
      const plain = plainValue(d.value)
      if (plain !== d.value && !UNREADABLE.test(plain)) {
        out.push({ ...d, value: plain })
        // width: min(348px, 100%) is 348px no wider than the box: the cap as max-width when the rule has none.
        const m = /^min\(\s*([^,()]+?)\s*,\s*(100%)\s*\)$/.exec(d.value)
        if (d.prop === 'width' && m && !has('max-width')) out.push({ prop: 'max-width', value: '100%', important: d.important })
      }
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
    for (const d of decls) {
      if (!for74.length) break
      const c = d.prop.startsWith('--') ? customPlain(d.value) : undefined
      const u = takenUnread(d, decls)
      const copy = c ? { gate: c.gate, decls: [{ ...d, value: c.value }] } : u !== 'none' ? u : undefined
      if (copy) out.push({ kind: 'group', prelude: copy.gate, children: [{ kind: 'rule', prelude: for74.join(','), body: copy.decls.map(printDecl).join(';') }] })
    }
  }
  return out
}

/** The CSS file as WebView 74 needs it, unchanged for a modern web view (everything added is a fallback it overrides,
 *  or inside GATE). */
export function css74(css: string): string {
  return print(rewrite(parse(css)))
}
