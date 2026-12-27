import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { useI18n } from '../../i18n'
import { fmt, numFmt } from '../format'
import { WORD } from '../word-strings'
import { ayahPopup } from '../ayah-popup'
import { cutsNumbers, wholeNumber } from '../whole-number'
import { MUSHAF } from './strings'
import { IP_FAMILY, SPLIT_AYAT, type IpIndex, type IpLine } from './indopak'
import type { HideLevel } from './hifz-store'
import type { Mark } from './MushafPage'
import type { Paper } from './editions'

// One page of the Indo-Pak mushaf (add-on 0072-add147 §4): its fifteen lines as QUL's layout puts the Complex's words,
// in the Complex's own Nastaleeq font, on «مسلم»'s clean paper, as the Madinah prints are drawn (MushafPage): no frame
// or ornament of ours, the page number and the thin head line in the app's font and colours. Each word is the file's
// characters as they are; a full line is spread to the measure (the space between words only), a centred one is
// centred. The ayah's number is the file's own, drawn by the font. A tap on a word opens its ayah's panel.

type Props = {
  page: number
  lines: IpLine[]
  index: IpIndex
  width: number
  height: number
  head: boolean
  suraName: (n: number) => string
  juzName: (page: number) => string
  paper: Paper
  selected?: Mark | null
  reciting?: Mark & { word: number }
  onAyah: (sura: number, aya: number) => void
  onPaper: () => void
  /** A long press on a word: its word sheet, the word's place in its ayah from 0 (as the Madinah prints). */
  onWordLong?: (sura: number, aya: number, word: number) => void
  /** Memorisation (as the Madinah prints): the words hidden, by «s:a:line:j» (ipWordKeys), and those revealed. */
  hidden?: Set<string>
  revealed?: Set<string>
  hideLevel?: HideLevel
  onReveal?: (keys: string[]) => void
}

const HEAD = 24
const FOOT = 24
const SIDE = 12

const IP_FACE = `'${IP_FAMILY}'`
type Ink = { w: number; a: number; d: number }
/** Each line's natural width and ink at 100 px in the Complex's font (canvas; the font is loaded before a page draws). */
function measure(lines: IpLine[]): Ink[] {
  const cv = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  return lines.map((L) => {
    const text = L.k === 'a' ? L.w.map((x) => (x[3] ? wholeNumber(x[0], IP_FACE) : x[0])).join(' ') : L.k === 'h' || L.k === 'b' ? L.t : L.k === 'hb' ? L.t : ''
    if (!cv || !text) return { w: 0, a: 0, d: 0 }
    cv.font = `100px ${IP_FACE}`
    const m = cv.measureText(text)
    // Where the canvas gives no ink box (Android 10's WebView 74), the font's own ascent and descent (hhea 2400 and
    // 1200 of 2048 units), its tallest marks included: smaller lines, never touching ones.
    const a = Number.isFinite(m.actualBoundingBoxAscent) ? m.actualBoundingBoxAscent : 117.2
    const d = Number.isFinite(m.actualBoundingBoxDescent) ? m.actualBoundingBoxDescent : 58.6
    return { w: m.width, a, d }
  })
}

/** The font size and the line pitch: the widest line at 0.97 of the measure, never so large that one line's lowest
 *  mark comes within 3 px of the next line's highest (CLAUDE.md §8: two lines never touch). */
export function fitIpPage(ink: Ink[], W: number, H: number, head: boolean, n = 15) {
  const IW = W - 2 * SIDE
  const pitch = Math.floor(((H - (head ? HEAD : 0) - FOOT) / n) * 100) / 100
  const widest = Math.max(1, ...ink.map((x) => x.w))
  let size = (0.97 * IW * 100) / widest
  for (let i = 1; i < ink.length; i++) {
    const t = ink[i - 1].d + ink[i].a
    if (t > 0) size = Math.min(size, ((pitch - 3) * 100) / t)
  }
  return { size: Math.max(6, Math.floor(size * 10) / 10), pitch }
}

export function IndopakPage(props: Props) {
  const { page, lines, width, height, head, index, selected, reciting } = props
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const num = numFmt(lang)
  const first = index.first[page - 1] ?? [1, 1]
  const label = fmt(s.pageLabel, { n: num(page), sura: props.suraName(first[0]), juz: props.juzName(page) })
  const ink = useMemo(() => measure(lines), [lines])
  const [fit, setFit] = useState<{ size: number; pitch: number } | null>(null)
  useLayoutEffect(() => setFit(fitIpPage(ink, width, height, head, lines.length)), [ink, width, height, head, lines.length])
  const ayahLabel = (sura: number, aya: number) => fmt(WORD[lang].ayahLabel, { n: num(aya), name: props.suraName(sura).replace(/^سورة /, '') })
  const style = { width, height } as CSSProperties
  const font: CSSProperties = { fontFamily: IP_FACE }
  // (the number and its pause mark, on an old web view that would turn the digits round: whole-number.ts)
  const endFont: CSSProperties = cutsNumbers(IP_FACE) ? { ...font, direction: 'rtl', unicodeBidi: 'bidi-override' } : font
  const press = usePress(props)
  // The two opening pages (al-Fatiha, al-Baqara's start) hold fewer lines: centred on the page, as the Madinah prints'
  // opening pages (MushafPage). Their empty lines at the end, by QUL's layout, are split above and below.
  const tail = lines.length - 1 - [...lines].reverse().findIndex((L) => L.k !== '-')
  const open = page <= 2 ? Math.floor((lines.length - 1 - tail) / 2) : 0
  return (
    <section className={`mp mp-ip paper-${props.paper}`} style={style} aria-label={label} data-page={page} data-edition="indopak" onClick={(ev) => {
      if (!(ev.target as HTMLElement).closest('.mw, .mw-end, button, a')) props.onPaper()
    }}>
      {head && (
        <div className="mp-head" aria-hidden="true">
          <span>{props.suraName(first[0])}</span>
          <span>{props.juzName(page)}</span>
        </div>
      )}
      {fit && (
        <div className="mp-body" lang="ar" dir="rtl" style={{ top: head ? HEAD : 0, bottom: FOOT, fontSize: `${fit.size}px`, lineHeight: `${fit.pitch}px` }} data-size={fit.size} data-pitch={fit.pitch}>
          {open > 0 && <div className="mp-spacer" style={{ height: open * fit.pitch }} aria-hidden="true" />}
          {lines.slice(0, lines.length - 2 * open).map((L, i) => {
            const h = { height: fit.pitch }
            // QUL's one line with both the title and the basmala (al-Baqara, page 2) is followed by an empty line: the
            // basmala is drawn there, under the title, as every other sura's.
            const prev = lines[i - 1]
            if (L.k === '-' && prev?.k === 'hb')
              return (
                <div key={i} className="mp-line is-center mp-bsm" style={{ ...h, ...font }} aria-hidden="true" data-line={i + 1}>
                  {prev.b}
                </div>
              )
            if (L.k === '-') return <div key={i} className="mp-line" style={h} aria-hidden="true" />
            if (L.k === 'h' || L.k === 'hb')
              return (
                <div key={i} className="mp-line mp-hdr" style={h} data-line={i + 1}>
                  <span className="mp-ip-t" role="img" aria-label={props.suraName(L.s)} style={font}>
                    <span aria-hidden="true">{L.t}</span>
                  </span>
                  {L.k === 'hb' && lines[i + 1]?.k !== '-' && (
                    <span className="mp-ip-b" aria-hidden="true" style={font}>
                      {L.b}
                    </span>
                  )}
                </div>
              )
            if (L.k === 'b')
              return (
                <div key={i} className="mp-line is-center mp-bsm" style={{ ...h, ...font }} aria-hidden="true" data-line={i + 1}>
                  {L.t}
                </div>
              )
            return (
              <div key={i} className={`mp-line${L.c ? ' is-center' : ''}`} style={h} data-line={i + 1}>
                {L.w.map(([t, ss, aa, end], j) => {
                  const sel = selected && selected.sura === ss && selected.aya === aa
                  const rec = reciting && reciting.sura === ss && reciting.aya === aa
                  const k = `${ss}:${aa}:${i}:${j}`
                  const hid = !end && props.hidden?.has(k) && !props.revealed?.has(k)
                  const cls = `${sel ? ' is-selected' : ''}${rec ? ' is-reciting' : ''}${hid ? ' is-hidden' : ''}${props.revealed?.has(k) ? ' is-revealed' : ''}`
                  if (end)
                    return (
                      <span key={j} role="button" tabIndex={0} className={`mw-end${cls}`} style={endFont} data-s={ss} data-a={aa} aria-label={ayahLabel(ss, aa)} aria-haspopup={ayahPopup()} onClick={() => props.onAyah(ss, aa)} onKeyDown={(ev) => {
                        if (ev.key === 'Enter' || ev.key === ' ') {
                          ev.preventDefault()
                          props.onAyah(ss, aa)
                        }
                      }}>
                        {t}
                      </span>
                    )
                  return (
                    <span key={j} className={`mw${cls}`} style={font} data-s={ss} data-a={aa} {...(hid ? { role: 'button', tabIndex: 0, 'aria-label': s.hiddenWord } : { 'aria-hidden': true })} {...press(i, j, ss, aa)}>
                      {t}
                    </span>
                  )
                })}
              </div>
            )
          })}
        </div>
      )}
      <div className="mp-foot" aria-hidden="true">
        {num(page)}
      </div>
    </section>
  )
}

/** A word's tap and long press, as the Madinah prints' (MushafPage pressFor): the tap opens its ayah, or, while
 *  memorising, reveals the word, its line or its ayah; the long press (500 ms, 10 px) opens its word sheet, except in
 *  the six ayat whose words the Nastaleeq file splits otherwise than the Hafs file (SPLIT_AYAT). */
function usePress(props: Props) {
  const timer = useRef(0)
  const start = useRef({ x: 0, y: 0, long: false })
  return (line: number, j: number, ss: number, aa: number) => {
    const k = `${ss}:${aa}:${line}:${j}`
    const place = props.index.place(props.page, line, j)
    return {
      onPointerDown: (ev: RPointerEvent) => {
        start.current = { x: ev.clientX, y: ev.clientY, long: false }
        window.clearTimeout(timer.current)
        if (props.onWordLong && place && !SPLIT_AYAT.has(`${ss}:${aa}`))
          timer.current = window.setTimeout(() => {
            start.current.long = true
            props.onWordLong!(ss, aa, place - 1)
          }, 500)
      },
      onPointerMove: (ev: RPointerEvent) => {
        if (Math.hypot(ev.clientX - start.current.x, ev.clientY - start.current.y) > 10) window.clearTimeout(timer.current)
      },
      onPointerUp: () => window.clearTimeout(timer.current),
      onPointerCancel: () => window.clearTimeout(timer.current),
      onContextMenu: (ev: { preventDefault: () => void }) => ev.preventDefault(),
      onClick: () => {
        if (start.current.long) return
        if (props.hidden?.has(k) && !props.revealed?.has(k) && props.onReveal) {
          const all = props.lines.flatMap((L, li) => (L.k === 'a' ? L.w.map((w, jj) => ({ s: w[1], a: w[2], li, jj, end: !!w[3] })) : []))
          const group = props.hideLevel === 'line' ? all.filter((x) => x.li === line) : props.hideLevel === 'ayah' ? all.filter((x) => x.s === ss && x.a === aa) : all.filter((x) => x.li === line && x.jj === j)
          return props.onReveal(group.filter((x) => !x.end).map((x) => `${x.s}:${x.a}:${x.li}:${x.jj}`))
        }
        props.onAyah(ss, aa)
      },
    }
  }
}
