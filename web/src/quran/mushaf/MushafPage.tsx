import { useEffect, useLayoutEffect, useMemo, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { useI18n } from '../../i18n'
import { arabicDigits, fmt, numFmt } from '../format'
import { Mkp } from '../../components/Ornaments'
import { AyahEnd } from '../AyahEnd'
import { mushafFamily, addMushafFont, useUthmaniSura, ayahText } from '../uthmani'
import { PAGES, SURA_AYAT } from '../../v2/reading/meta'
import type { QcfWord } from '../qcf-match'
import { v4Palette, type Edition, type Paper, type TajweedMode } from './editions'
import { familyOf, loadNamesFont, loadQbsml, NAMES_FAMILY, QBSML_FAMILY, qbsmlName, useDrawnPage, useFrameUrl, type DrawnPage } from './pages'
import { isOpening, OPENING, pageSlots, slotCount, type Slot } from './layout'
import { MUSHAF } from './strings'
import type { HideLevel } from './hifz-store'
import { WORD } from '../word-strings'
import { ayahPopup } from '../ayah-popup'

// One page of a print on clean paper (add-on 0072-add129 §7): no frame, header or ornament drawn by us. The words are
// the glyph codes of the print's page font, on their lines, in order; the ayah-end mark is that font's own glyph; the
// header is the Complex's own (1439) or the sura's name in QF's surah-name font (1422, 1405: add132 §1). The page
// number and the thin head line (sura and juz) are «مسلم»'s, in its own font and colours.

export type Mark = { sura: number; aya: number }
export type PageHandlers = {
  /** A tap on a word or an ayah-end mark: its ayah (CLAUDE.md §11: the ayah's panel opens). */
  onAyah: (sura: number, aya: number) => void
  /** A tap on the paper itself (not a word): the bars show or hide (add132 §3). */
  onPaper: () => void
  /** A long press on a word: its word sheet (add66 §3), the word's place in its ayah from 0. */
  onWordLong?: (sura: number, aya: number, word: number) => void
}
type Props = PageHandlers & {
  e: Edition
  page: number
  width: number
  height: number
  /** The thin head line (sura and juz) over the page, while the bars are hidden. */
  head: boolean
  suraName: (n: number) => string
  juzName: (page: number) => string
  tajweed: TajweedMode
  paper: Paper
  selected?: Mark | null
  reciting?: Mark & { word: number }
  /** Memorisation (add130 §1.1): the words hidden on this page, by «s:a:p», and those just revealed. */
  hidden?: Set<string>
  revealed?: Set<string>
  /** The words of a search result lit on the page, by «s:a:p» (add130 §1.6). */
  lit?: Set<string>
  /** While memorising: a tap on a hidden word reveals the word, its line or its ayah. */
  hideLevel?: HideLevel
  onReveal?: (keys: string[]) => void
}

const HEAD = 24
const FOOT = 24
const SIDE = 12

// One <style> holds every page's @font-palette-values rule for the 1439 print: the font's own palettes by name.
const paletteRules = new Map<string, string>()
function paletteName(family: string, mode: TajweedMode, paper: Paper): string {
  const name = `--mp-${family.replace(/\W+/g, '')}-${mode}-${paper}`
  if (!paletteRules.has(name)) {
    const p = v4Palette(mode, paper)
    paletteRules.set(name, `@font-palette-values ${name} { font-family: '${family}'; base-palette: ${p.base};${p.override ? ` override-colors: ${p.override};` : ''} }`)
    if (typeof document !== 'undefined') {
      let el = document.getElementById('mushaf-palettes')
      if (!el) {
        el = document.createElement('style')
        el.id = 'mushaf-palettes'
        document.head.append(el)
      }
      el.textContent = [...paletteRules.values()].join('\n')
    }
  }
  return name
}

/** A palette with every colour entry transparent: a hidden word keeps its place and its tap (memorisation). */
function hiddenPalette(family: string): string {
  const name = `--mp-${family.replace(/\W+/g, '')}-hidden`
  if (!paletteRules.has(name)) {
    const all = Array.from({ length: 16 }, (_, i) => `${i} transparent`).join(', ')
    paletteRules.set(name, `@font-palette-values ${name} { font-family: '${family}'; base-palette: 0; override-colors: ${all}; }`)
    const el = typeof document === 'undefined' ? null : document.getElementById('mushaf-palettes')
    if (el) el.textContent = [...paletteRules.values()].join('\n')
  }
  return name
}

/** Each word's natural width and ink at 100 px in its page font (canvas; the font is loaded before a page draws). */
function measure(family: string, words: QcfWord[]) {
  const cv = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  const out = new Map<QcfWord, { w: number; a: number; d: number }>()
  if (!cv) return out
  cv.font = `100px '${family}'`
  for (const w of words) {
    const m = cv.measureText(w.c)
    out.set(w, { w: m.width, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent })
  }
  return out
}

type Fit = { size: number; pitch: number; top: number; hw: number; hh: number; gap: number; opening: boolean }
/** The font size and line pitch for the page (add132 §4 for pages 1 and 2): the widest line at 0.97 of the measure,
 *  never so large that one line's lowest mark comes within 3 px of the next line's highest. */
export function fitPage(page: number, slots: Slot[], m: Map<QcfWord, { w: number; a: number; d: number }>, W: number, H: number, head: boolean): Fit {
  const IW = W - 2 * SIDE
  const bodyH = H - (head ? HEAD : 0) - FOOT
  const lines = slots.filter((s): s is Extract<Slot, { kind: 'ayat' }> => s.kind === 'ayat')
  const nat = (s: Extract<Slot, { kind: 'ayat' }>) => s.words.reduce((t, w) => t + (m.get(w)?.w ?? 0), 0) + (isOpening(page) ? (s.words.length - 1) * 18 : 0)
  const ink = (s: Extract<Slot, { kind: 'ayat' }>) => ({ a: Math.max(0, ...s.words.map((w) => m.get(w)?.a ?? 0)), d: Math.max(0, ...s.words.map((w) => m.get(w)?.d ?? 0)) })
  const widest = Math.max(1, ...lines.map(nat))
  if (isOpening(page)) {
    let k = (0.97 * IW) / OPENING.hw
    let size = (OPENING.widest * k * 100) / widest
    const block = (kk: number, sz: number) => {
      const need = Math.max(0, ...lines.slice(1).map((l, i) => ((ink(lines[i]).d + ink(l).a) * sz) / 100 + 3))
      const pitch = Math.max(OPENING.pitch * kk, need)
      const hw = OPENING.hw * kk
      const hh = (hw * 45) / 444
      const nLines = lines.length + (page === 2 ? 1 : 0)
      const gap = Math.max(4, OPENING.gap * kk - pitch / 2)
      return { pitch, hw, hh, gap, total: hh + gap + nLines * pitch }
    }
    let b = block(k, size)
    if (b.total > bodyH - 8) {
      const f = (bodyH - 8) / b.total
      k *= f
      size *= f
      b = block(k, size)
    }
    return { size: Math.floor(size * 10) / 10, pitch: Math.floor(b.pitch * 100) / 100, top: Math.max(0, Math.round((bodyH - b.total) / 2)), hw: Math.round(b.hw), hh: Math.round(b.hh), gap: Math.round(b.gap), opening: true }
  }
  const pitch = Math.floor((bodyH / slotCount(page)) * 100) / 100
  let size = (0.97 * IW * 100) / widest
  for (let i = 1; i < slots.length; i++) {
    const a = slots[i - 1]
    const b = slots[i]
    if (a.kind !== 'ayat' || b.kind !== 'ayat') continue
    const t = ink(a).d + ink(b).a
    if (t > 0) size = Math.min(size, ((pitch - 3) * 100) / t)
  }
  const hw = Math.round(0.97 * IW)
  return { size: Math.floor(size * 10) / 10, pitch, top: 0, hw, hh: Math.round(Math.min((hw * 45) / 444, pitch - 2)), gap: 0, opening: false }
}

/** The bismillah in the print's own page-1 font: al-Fatiha 1's four words (the surah-name font has no bismillah). */
function useBismillah(e: Edition): DrawnPage | undefined {
  return useDrawnPage(e, 1)
}

export function MushafPage(props: Props) {
  const { e, page, width, height, head } = props
  const drawn = useDrawnPage(e, page)
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const num = numFmt(lang)
  const first = PAGES[page - 1] ?? [1, 1]
  const label = fmt(s.pageLabel, { n: num(page), sura: props.suraName(first[0]), juz: props.juzName(page) })
  const style = { width, height } as CSSProperties
  return (
    <section className={`mp paper-${props.paper}`} style={style} aria-label={label} data-page={page} data-edition={e.key} onClick={(ev) => {
      if (!(ev.target as HTMLElement).closest('.mw, .mw-end, button, a')) props.onPaper()
    }}>
      {head && (
        <div className="mp-head" aria-hidden="true">
          <span>{props.suraName(first[0])}</span>
          <span>{props.juzName(page)}</span>
        </div>
      )}
      {drawn === undefined ? (
        <p className="mp-loading small" role="status">
          {s.loading}
        </p>
      ) : drawn.ok ? (
        <QcfBody {...props} words={drawn.words} />
      ) : (
        <FallbackBody {...props} />
      )}
      <div className="mp-foot" aria-hidden="true">
        {num(page)}
      </div>
    </section>
  )
}

function QcfBody(props: Props & { words: QcfWord[] }) {
  const { e, page, width, height, head, words, tajweed, paper, selected, reciting, hidden, revealed, lit } = props
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const num = numFmt(lang)
  const family = familyOf(e.font, page)
  const bsm = useBismillah(e)
  const [extraReady, setExtraReady] = useState(false)
  const m = useMemo(() => measure(family, words), [family, words])
  const slots = useMemo(() => {
    const widths = new Map<number, number>()
    for (const w of words) widths.set(w.l, (widths.get(w.l) ?? 0) + (m.get(w)?.w ?? 0))
    return pageSlots(page, words, widths, (sura) => SURA_AYAT[sura] ?? 0)
  }, [page, words, m])
  // The header's font (and the 1439 frame, from its package) only on a page that has a sura header: the online
  // preview's page asks for nothing more than its own fonts.
  const hasHeader = slots.some((x) => x.kind === 'header')
  useEffect(() => {
    if (!hasHeader) return
    let alive = true
    void Promise.all([e.header === 'nashr' ? loadQbsml() : loadNamesFont()]).then(() => alive && setExtraReady(true))
    return () => {
      alive = false
    }
  }, [e.header, hasHeader])
  const frameSrc = useFrameUrl(e.header === 'nashr' && hasHeader)
  const [fit, setFit] = useState<Fit | null>(null)
  useLayoutEffect(() => {
    setFit(fitPage(page, slots, m, width, height, head))
  }, [page, slots, m, width, height, head])
  if (!fit) return null
  const pal = e.tajweed ? `${paletteName(family, tajweed, paper)}` : undefined
  const bsmFamily = familyOf(e.font, 1)
  const bsmPal = e.tajweed ? paletteName(bsmFamily, tajweed, paper) : undefined
  const bsmWords = bsm?.ok ? bsm.words.filter((w) => w.s === 1 && w.a === 1 && w.t === 'word') : []
  const wordStyle: CSSProperties = { fontFamily: `'${family}'`, fontPalette: pal }
  const ayahLabel = (sura: number, aya: number) => fmt(WORD[lang].ayahLabel, { n: num(aya), name: props.suraName(sura).replace(/^سورة /, '') })
  const body: CSSProperties = { top: head ? HEAD : 0, bottom: FOOT, fontSize: `${fit.size}px`, lineHeight: `${fit.pitch}px` }
  const press = pressFor(props, words)
  return (
    <div className={`mp-body${fit.opening ? ' is-opening' : ''}`} lang="ar" dir="rtl" style={body} data-size={fit.size} data-pitch={fit.pitch}>
      {fit.opening && <div className="mp-spacer" style={{ height: fit.top }} aria-hidden="true" />}
      {slots.map((slot) => {
        if (slot.kind === 'header') {
          const h = fit.opening ? fit.hh : Math.min(fit.hh, fit.pitch)
          return (
            <div key={slot.line} className="mp-line mp-hdr" style={{ height: fit.opening ? fit.hh + fit.gap : fit.pitch }} data-line={slot.line}>
              {e.header === 'nashr' ? (
                <div className="mp-frame" role="img" aria-label={props.suraName(slot.sura)} style={{ width: fit.hw, height: h, backgroundImage: frameSrc ? `url(${frameSrc})` : undefined }}>
                  <span aria-hidden="true" style={{ fontFamily: `'${QBSML_FAMILY}'`, fontSize: Math.round(h * 0.62), opacity: extraReady ? 1 : 0 }}>
                    {qbsmlName(slot.sura)}
                  </span>
                </div>
              ) : (
                <span className="mp-sn" role="img" aria-label={props.suraName(slot.sura)} dir="ltr" style={{ fontFamily: `'${NAMES_FAMILY}'`, fontSize: Math.round((fit.opening ? fit.hh : fit.pitch) * 0.7), opacity: extraReady ? 1 : 0 }}>
                  {`${String(slot.sura).padStart(3, '0')} surah`}
                </span>
              )}
            </div>
          )
        }
        if (slot.kind === 'bismillah')
          return (
            <div key={slot.line} className="mp-line is-center mp-bsm" style={{ height: fit.pitch }} aria-hidden="true" data-line={slot.line}>
              {bsmWords.map((w) => (
                <span key={w.p} className="mg" style={{ fontFamily: `'${bsmFamily}'`, fontPalette: bsmPal }}>
                  {w.c}
                </span>
              ))}
            </div>
          )
        if (slot.kind === 'empty') return fit.opening ? null : <div key={slot.line} className="mp-line" style={{ height: fit.pitch }} aria-hidden="true" />
        return (
          <div key={slot.line} className={`mp-line${fit.opening || slot.short ? ' is-center' : ''}`} style={{ height: fit.pitch }} data-line={slot.line}>
            {slot.words.map((w, i) => {
              const k = `${w.s}:${w.a}:${w.p}`
              // Two of QF's glyphs can stand for one word of the Complex's (accepted-diffs.ts): the same k, its own key.
              const key = `${k}:${i}`
              const sel = selected && selected.sura === w.s && selected.aya === w.a
              const rec = reciting && reciting.sura === w.s && reciting.aya === w.a
              const cls = `${sel ? ' is-selected' : ''}${rec ? ' is-reciting' : ''}${rec && w.t === 'word' && (w.o ? w.o.includes(reciting!.word) : reciting!.word === w.p) ? ' is-word' : ''}${hidden?.has(k) && !revealed?.has(k) ? ' is-hidden' : ''}${revealed?.has(k) ? ' is-revealed' : ''}${lit?.has(k) ? ' is-lit' : ''}`
              if (w.t === 'end')
                return (
                  <span key={key} role="button" tabIndex={0} className={`mw-end${cls}`} style={wordStyle} data-s={w.s} data-a={w.a} aria-label={ayahLabel(w.s, w.a)} aria-haspopup={ayahPopup()} onClick={() => props.onAyah(w.s, w.a)} onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                      ev.preventDefault()
                      props.onAyah(w.s, w.a)
                    }
                  }}>
                    {w.c}
                  </span>
                )
              return (
                <span key={key} className={`mw${cls}`} style={cls.includes('is-hidden') && e.tajweed ? { ...wordStyle, fontPalette: hiddenPalette(family) } : wordStyle} data-s={w.s} data-a={w.a} data-p={w.p} {...(cls.includes('is-hidden') ? { role: 'button', tabIndex: 0, 'aria-label': s.hiddenWord } : { 'aria-hidden': true })} {...press(w)}>
                  {w.c}
                </span>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

/** A word's tap and long press: the tap opens its ayah, or, while memorising, reveals the hidden word; the long press
 *  (500 ms, 10 px) opens its word sheet. */
function pressFor(props: Props, all: QcfWord[]) {
  return (w: QcfWord) => {
    let timer = 0
    let x = 0
    let y = 0
    let long = false
    const k = `${w.s}:${w.a}:${w.p}`
    return {
      onPointerDown: (ev: RPointerEvent) => {
        long = false
        x = ev.clientX
        y = ev.clientY
        window.clearTimeout(timer)
        if (props.onWordLong)
          timer = window.setTimeout(() => {
            long = true
            props.onWordLong!(w.s, w.a, w.p - 1)
          }, 500)
      },
      onPointerMove: (ev: RPointerEvent) => {
        if (Math.hypot(ev.clientX - x, ev.clientY - y) > 10) window.clearTimeout(timer)
      },
      onPointerUp: () => window.clearTimeout(timer),
      onPointerCancel: () => window.clearTimeout(timer),
      onContextMenu: (ev: { preventDefault: () => void }) => ev.preventDefault(),
      onClick: () => {
        if (long) return
        if (props.hidden?.has(k) && !props.revealed?.has(k) && props.onReveal) {
          const group = props.hideLevel === 'line' ? all.filter((x) => x.l === w.l) : props.hideLevel === 'ayah' ? all.filter((x) => x.s === w.s && x.a === w.a) : [w]
          return props.onReveal(group.filter((x) => x.t === 'word').map((x) => `${x.s}:${x.a}:${x.p}`))
        }
        props.onAyah(w.s, w.a)
      },
    }
  }
}

/** The page could not be drawn in its font (its words did not come, or did not match the Complex's letter for
 *  letter): the Complex's own text of the page's ayat, in its font, so nothing else is shown in its place. */
function FallbackBody(props: Props) {
  const { page, head } = props
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const num = numFmt(lang)
  const [fs, fa] = PAGES[page - 1] ?? [1, 1]
  const [ns, na] = PAGES[page] ?? [115, 1]
  const suras = useMemo(() => {
    const out: number[] = []
    for (let x = fs; x <= Math.min(114, na === 1 ? ns - 1 : ns); x++) out.push(x)
    return out
  }, [fs, ns, na])
  useEffect(() => addMushafFont('hafs'), [])
  return (
    <div className="mp-body mp-fallback" lang="ar" dir="rtl" style={{ top: head ? HEAD : 0, bottom: FOOT, fontFamily: `'${mushafFamily('hafs')}'` }}>
      <p className="small mp-fallback-note" lang={lang}>
        {s.fallback}
      </p>
      {suras.map((x) => (
        <FallbackSura key={x} sura={x} from={x === fs ? fa : 1} to={x === ns ? na - 1 : SURA_AYAT[x] ?? 0} onAyah={props.onAyah} label={(a) => fmt(WORD[lang].ayahLabel, { n: num(a), name: props.suraName(x).replace(/^سورة /, '') })} />
      ))}
    </div>
  )
}
function FallbackSura({ sura, from, to, onAyah, label }: { sura: number; from: number; to: number; onAyah: (s: number, a: number) => void; label: (a: number) => string }) {
  const u = useUthmaniSura(sura, 'hafs')
  if (!u) return null
  return (
    <p className="mp-fallback-text">
      {u.ayat.slice(from - 1, to).map((a) => (
        <span key={a.aya} className="ayah" onClick={() => onAyah(sura, a.aya)}>
          <AyahEnd text={ayahText(a)} hidden>
            <button type="button" className="mp-fallback-num" aria-label={label(a.aya)}>
              <Mkp n={arabicDigits(a.aya)} size={24} />
            </button>
          </AyahEnd>{' '}
        </span>
      ))}
    </p>
  )
}

