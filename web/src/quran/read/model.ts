// The Quran reading screen's state, with nothing drawn (approved by Talal 24 December 11:36; relay
// brief-reader-1224.md): what the ayah at the top of the screen is and its page and juz, the last place of each sura,
// when the two bars go and come back, the player's line, and the options' rows in their order. The one order serves
// every look: this file and useReader.ts are the state and the words, ReaderParts.tsx draws them in the present look,
// and another look draws the same. Tested in worker/test/reader-1224.test.ts.
import { barStep, BAR_START, type BarState } from '../../v2/nav/bar-hide'
import { juzOf, pageOf, SURA_AYAT } from '../../v2/reading/meta'

// ── The ayah at the top of the screen ──

/** The first line of an ayah on the screen: its top and its height, in px. */
export type LineBox = { top: number; height: number }

/** The ayah at the top of the reading: the first that begins on the line at `y`; with none beginning there, the one
 *  that is going on over it. `start(i)` is the first line of the i-th ayah (0-based; read as few as possible: a long
 *  sura has 286, and this runs while the page scrolls); the ayat come one after another, so their starts only grow. */
export function topAyah(count: number, start: (i: number) => LineBox | null, y: number): number {
  if (count < 1) return 1
  let lo = 0
  let hi = count - 1
  let found = count
  // the first ayah that begins at the line or under it (a little over it counts: the line's own room above its letters)
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const b = start(mid)
    if (b && b.top + b.height * 0.4 >= y) {
      found = mid
      hi = mid - 1
    } else lo = mid + 1
  }
  const next = found < count ? start(found) : null
  if (next && next.top <= y + next.height * 0.9) return found + 1
  return Math.max(1, found)
}

/** Where an ayah is in the Madinah mushaf. */
export const whereOf = (sura: number, aya: number) => ({ aya, page: pageOf(sura, aya), juz: juzOf(sura, aya) })

// ── The last place of each sura ──

/** By the sura's number: the ayah to open at, and when it was written (ms). */
export type Places = Record<string, [aya: number, at: number]>
const isAya = (sura: number, a: unknown): a is number => Number.isInteger(a) && (a as number) >= 1 && (a as number) <= (SURA_AYAT[sura] ?? 0)
/** Whatever was stored, made safe: suras 1–114, ayat inside them. */
export function cleanPlaces(v: unknown): Places {
  const out: Places = {}
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out
  for (const [k, p] of Object.entries(v as Record<string, unknown>)) {
    const n = Number(k)
    if (!Number.isInteger(n) || n < 1 || n > 114 || !Array.isArray(p)) continue
    const [aya, at] = p as unknown[]
    if (isAya(n, aya)) out[String(n)] = [aya, Number.isFinite(at) ? (at as number) : 0]
  }
  return out
}
/** The reader's one last place (prefs.ts `last`, in iCloud's copy too) and when it was written. */
export type LastRead = { sura: number; aya: number; at: number }
/** The ayah a sura opens at with none in its link: its own last place; the reader's one last place where that is in this
 *  sura and newer (another phone's, through iCloud) or the only one (read before the places were kept); else its start. */
export function placeOf(places: Places, last: LastRead | undefined, sura: number): number {
  const own = places[String(sura)]
  const other = last?.sura === sura && isAya(sura, last.aya) ? last : undefined
  if (own && other) return other.at > own[1] ? other.aya : own[0]
  return own?.[0] ?? other?.aya ?? 1
}
/** A sura read to its end opens from its start the next time. */
export const withPlace = (places: Places, sura: number, aya: number, finished: boolean, at: number): Places => ({ ...places, [String(sura)]: [finished ? 1 : aya, at] })

// ── The two bars ──

/** The top bar and the player go while the page is read down and come back on scrolling up, on a tap on the paper, at
 *  the page's top and end, and when the focus moves into them (`focus`). A tap on the paper with the bars there puts them
 *  away. A move the reader did not make (`jump`: the recitation's own following, the last place, «من أول السورة») moves
 *  the page and nothing else. The steps of a scroll are the floating bar's (v2/nav/bar-hide.ts), with no return on a
 *  pause: reading is pauses. */
export type ReadBarEvent = { kind: 'scroll'; y: number; max: number } | { kind: 'jump'; y: number } | { kind: 'tap' } | { kind: 'focus' } | { kind: 'reset' }
export function readBarStep(s: BarState, e: ReadBarEvent): BarState {
  if (e.kind === 'tap') return { ...s, hidden: !s.hidden, travel: 0 }
  if (e.kind === 'jump') return { ...s, lastY: e.y, travel: 0 }
  if (e.kind === 'reset') return BAR_START
  if (e.kind === 'focus') return s.hidden ? { ...s, hidden: false, travel: 0 } : s
  return barStep(s, e)
}
/** The state kept outside React: only the change of «hidden» is told (each scroll event would draw the page again). */
export function readBars(onHidden: (hidden: boolean) => void) {
  let s: BarState = BAR_START
  return {
    step(e: ReadBarEvent) {
      const next = readBarStep(s, e)
      const flip = next.hidden !== s.hidden
      s = next
      if (flip) onHidden(next.hidden)
    },
    get hidden() {
      return s.hidden
    },
  }
}

// ── Whose a move is ──

/** ms: how late the recitation's move may begin (a slow phone, a page still being drawn), and how far apart two steps of
 *  one move may be. */
export const OWN = { late: 3000, step: 500 } as const
/** The page moves itself: the recitation brings its ayah to the middle, a link and the last place open it at theirs. Such
 *  a move is told before it is made (`begin`: for so long at least), and it is the page's until it comes to rest, however
 *  late its steps come. Counted as one second from the press, as it was, a recording slow to come or a busy page outlasted
 *  it (in Chrome and in WebKit, 24 December): the player went away from under the finger that had pressed it. The reader's
 *  finger or wheel ends it at once (`end`): what follows is theirs. */
export function ownMoves(now: () => number) {
  let until = 0
  return {
    begin: (ms: number) => void (until = Math.max(until, now() + ms)),
    end: () => void (until = 0),
    /** Asked at each step of a scroll: is it the page's own? */
    step(): boolean {
      const t = now()
      if (t >= until) return false
      until = Math.max(until, t + OWN.step)
      return true
    },
  }
}

// ── The player ──

/** What the recitation is doing for this sura, from the app's one recitation (recitation.ts). */
export type PlayerInput = {
  sura: number
  ayat: number
  top: number
  /** The chosen reciter has this sura (timed, or as a whole). */
  has: boolean
  whole: boolean
  offline: boolean
  rec: { status: 'idle' } | { status: 'error'; sura: number } | { status: 'loading' | 'playing' | 'paused'; sura: number; from: number; to: number; aya: number; whole?: boolean }
}
export type PlayerState = {
  /** What the button does now. */
  action: 'play' | 'pause' | 'resume'
  on: boolean
  busy: boolean
  disabled: boolean
  /** The ayah a press on «استمع» begins from: the one at the top of the screen, in the whole sura's range, so that the
   *  previous ayah and «بعد السورة» stay as they were (a sura this voice has whole only: its start). */
  at: number
  /** The line under the reciter's name. */
  line: { kind: 'from'; aya: number } | { kind: 'now'; n: number; of: number } | { kind: 'whole' } | { kind: 'offline' } | { kind: 'failed' } | { kind: 'none' }
}
export function playerState({ sura, ayat, top, has, whole, offline, rec }: PlayerInput): PlayerState {
  const live = rec.status !== 'idle' && rec.status !== 'error' && rec.sura === sura ? rec : null
  const at = whole ? 1 : Math.min(Math.max(1, top), ayat)
  const line = (): PlayerState['line'] => {
    if (live) return live.whole ? { kind: 'whole' } : { kind: 'now', n: live.aya - live.from + 1, of: live.to - live.from + 1 }
    if (!has) return { kind: 'none' }
    if (offline) return { kind: 'offline' }
    if (rec.status === 'error' && rec.sura === sura) return { kind: 'failed' }
    return whole ? { kind: 'whole' } : { kind: 'from', aya: at }
  }
  return {
    action: !live ? 'play' : live.status === 'paused' ? 'resume' : 'pause',
    on: !!live,
    busy: live?.status === 'loading',
    disabled: !live && (offline || !has),
    at,
    line: line(),
  }
}

// ── The options, one row each, in the board's order ──

export type OptionId = 'reciter' | 'mode' | 'translit' | 'masahif' | 'qiraat' | 'display' | 'repeat' | 'download' | 'start' | 'about'
export type OptionRow = { id: OptionId; label: string; value?: string; sub?: string; kind: 'open' | 'switch' | 'act' | 'own'; on?: boolean }
export type OptionsInput = {
  /** The page or the ayat. */
  mode: 'mushaf' | 'ayah'
  /** Hafs's recitation is heard over Hafs's text alone (add-on 0072-add65). */
  recitation: boolean
  /** The chosen reciter has this sura ayah by ayah (else whole only: no options of the ayat). */
  byAyah: boolean
  /** The reciter's suras can be kept on the device, or the row says why not. */
  download: boolean
  translit: boolean
  words: Record<OptionId, string>
  values: Partial<Record<OptionId, string>>
  subs: Partial<Record<OptionId, string>>
}
export function optionRows({ mode, recitation, byAyah, download, translit, words, values, subs }: OptionsInput): OptionRow[] {
  const row = (id: OptionId, kind: OptionRow['kind'] = 'open'): OptionRow => ({ id, label: words[id], value: values[id], sub: subs[id], kind })
  return [
    ...(recitation ? [row('reciter')] : []),
    row('mode'),
    ...(mode === 'ayah' ? [{ ...row('translit', 'switch'), on: translit }] : []),
    row('masahif'),
    row('qiraat'),
    row('display'),
    ...(recitation && byAyah ? [row('repeat')] : []),
    ...(recitation && download ? [row('download', 'own')] : []),
    row('start', 'act'),
    row('about'),
  ]
}
