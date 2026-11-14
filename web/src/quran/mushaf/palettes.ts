import { v4Palette, type Paper, type TajweedMode } from './editions'

// The 1439 print's colour font palettes as CSS (@font-palette-values), one <style> for every page's rules: the font's
// own palettes by name (editions.ts v4Palette). Used by the reader's pages (MushafPage.tsx) and by an ayah drawn in
// its page's font elsewhere (mushaf-ayah/, add-on 0072-add167). The font is never changed.
const paletteRules = new Map<string, string>()
function writeRules() {
  if (typeof document === 'undefined') return
  let el = document.getElementById('mushaf-palettes')
  if (!el) {
    el = document.createElement('style')
    el.id = 'mushaf-palettes'
    document.head.append(el)
  }
  el.textContent = [...paletteRules.values()].join('\n')
}

/** The name of a page font's palette for a tajweed mode on a paper. */
export function paletteName(family: string, mode: TajweedMode, paper: Paper): string {
  const name = `--mp-${family.replace(/\W+/g, '')}-${mode}-${paper}`
  if (!paletteRules.has(name)) {
    const p = v4Palette(mode, paper)
    paletteRules.set(name, `@font-palette-values ${name} { font-family: '${family}'; base-palette: ${p.base};${p.override ? ` override-colors: ${p.override};` : ''} }`)
    writeRules()
  }
  return name
}

/** A palette with every colour entry transparent: a hidden word keeps its place and its tap (memorisation). */
export function hiddenPalette(family: string): string {
  const name = `--mp-${family.replace(/\W+/g, '')}-hidden`
  if (!paletteRules.has(name)) {
    const all = Array.from({ length: 16 }, (_, i) => `${i} transparent`).join(', ')
    paletteRules.set(name, `@font-palette-values ${name} { font-family: '${family}'; base-palette: 0; override-colors: ${all}; }`)
    // As before (MushafPage): written to the <style> only when it is already there.
    const el = typeof document === 'undefined' ? null : document.getElementById('mushaf-palettes')
    if (el) el.textContent = [...paletteRules.values()].join('\n')
  }
  return name
}
