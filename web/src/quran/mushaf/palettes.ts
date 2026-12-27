import { v4Palette, type Paper, type TajweedMode } from './editions'

// The 1439 print's colour font palettes as CSS (@font-palette-values), one sheet for every page's rules: the font's
// own palettes by name (editions.ts v4Palette). Used by the reader's pages (MushafPage.tsx) and by an ayah drawn in
// its page's font elsewhere (mushaf-ayah/, add-on 0072-add167). The font is never changed.
const named = new Set<string>()
/** The sheet is one the page adopts: the app's content policy (style-src 'self', public/_headers) refuses a <style> a script writes, and the
 *  print then stood in the font's first palette, black letters on the night's paper (27 December 2026). Before iOS 16.4, which adopts none, each
 *  rule goes into the app's own sheet, which the policy leaves to its scripts. */
let sheet: CSSStyleSheet | null | undefined
/** False where there is no sheet to write in yet: the rule is asked for again. */
function write(rule: string): boolean {
  if (typeof document === 'undefined') return true
  if (sheet === undefined) {
    try {
      sheet = 'adoptedStyleSheets' in document ? new CSSStyleSheet() : null
      if (sheet) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
    } catch {
      sheet = null
    }
  }
  const own = sheet ?? [...document.styleSheets].find((s) => s.ownerNode instanceof HTMLLinkElement && new URL(s.href ?? '', location.href).origin === location.origin)
  if (!own) return false
  try {
    own.insertRule(rule, own.cssRules.length)
  } catch {
    // a browser without @font-palette-values (before iOS 15.4, Chrome 101) draws the font's first palette
  }
  return true
}
function add(name: string, rule: string) {
  if (write(rule)) named.add(name)
}

/** The name of a page font's palette for a tajweed mode on a paper. */
export function paletteName(family: string, mode: TajweedMode, paper: Paper): string {
  const name = `--mp-${family.replace(/\W+/g, '')}-${mode}-${paper}`
  if (!named.has(name)) {
    const p = v4Palette(mode, paper)
    add(name, `@font-palette-values ${name} { font-family: '${family}'; base-palette: ${p.base};${p.override ? ` override-colors: ${p.override};` : ''} }`)
  }
  return name
}

/** A palette with every colour entry transparent: a hidden word keeps its place and its tap (memorisation). */
export function hiddenPalette(family: string): string {
  const name = `--mp-${family.replace(/\W+/g, '')}-hidden`
  if (!named.has(name)) {
    const all = Array.from({ length: 16 }, (_, i) => `${i} transparent`).join(', ')
    add(name, `@font-palette-values ${name} { font-family: '${family}'; base-palette: 0; override-colors: ${all}; }`)
  }
  return name
}
